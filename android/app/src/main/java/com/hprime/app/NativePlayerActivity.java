package com.hprime.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PictureInPictureParams;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Html;
import android.text.TextUtils;
import android.util.Log;
import android.util.Rational;
import android.util.TypedValue;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.ResolvingDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.hls.HlsMediaSource;
import androidx.media3.exoplayer.trackselection.AdaptiveTrackSelection;
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector;
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.CaptionStyleCompat;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.SubtitleView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Cinema-Grade Fullscreen Native Player (ExoPlayer / Media3)
 * Inspired by Netflix / Apple TV / Prime Video mobile UX:
 *  - Prominent Top Header with Back Button, Title, Server Switcher, Subtitles/CC, Aspect Ratio, & Quality controls
 *  - High-Performance In-Memory Subtitle Engine (parses WebVTT and SubDL .zip/.srt directly)
 *  - Seamless Server Switcher for Mapple Jupiter Moon sources
 *  - Dynamic Adaptive Bitrate (ABR) with DefaultBandwidthMeter
 *  - Automatic Offline Drop / Network Recovery with Seamless Auto-Resume
 *  - Thumb-friendly Center Play/Pause and 10s Seek buttons
 *  - Double-Tap anywhere to seek (Left: -10s, Right: +10s) with animated HUD
 */
public class NativePlayerActivity extends Activity {

    public static volatile NativePlayerActivity sCurrentActivity = null;

    private static final String TAG = "HPRIME_EXO";
    private static final int COLOR_PRIMARY_RED = 0xFFE50914;
    private static final long START_TIMEOUT_MS = 15000;
    private static final long HUD_TIMEOUT_MS = 4000;

    private ExoPlayer player;
    private PlayerView playerView;
    private SubtitleView hudSubtitleView;
    private DefaultTrackSelector trackSelector;
    private DefaultBandwidthMeter bandwidthMeter;
    private long pendingSeekMs = 0;

    // HUD Views
    private FrameLayout hudOverlay;
    private LinearLayout topHeader;
    private LinearLayout centerControls;
    private LinearLayout bottomBar;
    private TextView titleView;
    private TextView subtitleView;
    private TextView serverBtn;
    private TextView captionBtn;
    private TextView fitBtn;
    private TextView qualityBtn;
    private TextView playPauseBtn;
    private TextView timeCurrentView;
    private TextView timeDurationView;
    private SeekBar timeSeekBar;
    private TextView doubleTapFeedback;
    private TextView networkPill;

    // Network State
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;
    private boolean isNetworkOffline = false;

    // Server State
    private static class ServerItem {
        String id;
        String name;
        String url;
    }
    private final List<ServerItem> serverList = new ArrayList<>();
    private String currentUrl;
    private String currentSourceName = "Mapple 4K";
    private DataSource.Factory currentDataSourceFactory;
    private static final int STREAM_XOR_KEY = 42;

    public static String decryptStreamToken(String token) {
        if (token == null) return null;
        String cleanToken = token;
        if (cleanToken.startsWith("hprime://stream/")) {
            cleanToken = cleanToken.substring("hprime://stream/".length());
        } else if (cleanToken.startsWith("hp://")) {
            cleanToken = cleanToken.substring("hp://".length());
        }
        if (!cleanToken.startsWith("hp_enc_")) return token;
        try {
            String b64 = cleanToken.substring("hp_enc_".length()).replace("-", "+").replace("_", "/");
            while (b64.length() % 4 != 0) {
                b64 += "=";
            }
            byte[] decodedBytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            String scrambled = new String(decodedBytes, "ISO-8859-1");
            char[] chars = scrambled.toCharArray();
            for (int i = 0; i < chars.length; i++) {
                chars[i] = (char) (chars[i] ^ STREAM_XOR_KEY);
            }
            String raw = new String(chars);
            String[] parts = raw.split(":");
            if (parts.length < 3) return token;
            StringBuilder urlBuilder = new StringBuilder();
            for (int i = 2; i < parts.length; i++) {
                if (i > 2) urlBuilder.append(":");
                urlBuilder.append(parts[i]);
            }
            return urlBuilder.toString();
        } catch (Exception e) {
            return token;
        }
    }

    // Subtitle State
    private static class SubtitleTrackOption {
        String label;
        String lang;
        String url;
    }
    private static class SrtCue {
        long startMs;
        long endMs;
        CharSequence text;
    }
    private final List<SubtitleTrackOption> subtitleOptions = new ArrayList<>();
    private final List<SrtCue> activeCuesList = new ArrayList<>();
    private int selectedSubtitleIndex = 0; // 0 = Off

    private boolean isHudVisible = true;
    private boolean isUserSeeking = false;
    private static int sFitMode = AspectRatioFrameLayout.RESIZE_MODE_FIT;

    private Tracks.Group videoGroup;
    private final List<Format> videoFormats = new ArrayList<>();
    private int lastVideoHeight = 0;
    private boolean playbackStarted = false;
    private boolean playbackResultReported = false;

    // PiP, Next Episode Countdown & Post-Play Screen State
    private JSONObject nextEpisodeObj = null;
    private JSONArray recommendationsArr = null;
    private boolean isMovie = false;
    private FrameLayout nextEpisodeCountdownCard;
    private TextView countdownTimerView;
    private TextView countdownTitleView;
    private boolean isCountdownActive = false;
    private boolean userDismissedNextEp = false;
    private int countdownSecondsRemaining = 10;
    private FrameLayout postPlayOverlay;
    private TextView pipBtn;
    private TextView audioBtn;
    private TextView skipIntroBtn;
    private ProgressBar bufferingSpinner;
    private BroadcastReceiver noisyReceiver = null;
    private long subtitleOffsetMs = 0;
    private long introStartMs = 0;
    private long introEndMs = 85000;
    private boolean hasIntro = false;
    private final Runnable countdownTickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isCountdownActive || userDismissedNextEp) return;
            countdownSecondsRemaining--;
            if (countdownTimerView != null) {
                countdownTimerView.setText("Next in " + countdownSecondsRemaining + "s");
            }
            if (countdownSecondsRemaining <= 0) {
                triggerPlayNextEpisode();
            } else {
                mainHandler.postDelayed(this, 1000);
            }
        }
    };
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable hideHudRunnable = this::hideHud;
    private final Runnable updateProgressRunnable = new Runnable() {
        @Override
        public void run() {
            updateTimelineProgress();
            renderActiveSubtitles();
            if (player != null && player.isPlaying()) {
                mainHandler.postDelayed(this, 250);
            }
        }
    };

    private void reportPlaybackResult(String result, String message) {
        if (playbackResultReported) return;
        playbackResultReported = true;
        if ("closed".equals(result)) {
            long curPos = player != null ? player.getCurrentPosition() : 0;
            long dur = player != null ? player.getDuration() : 0;
            message = (curPos / 1000) + ":" + (dur > 0 ? (dur / 1000) : 0);
        }
        ExoPlayerPlugin.reportPlaybackResult(result, message);
    }

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Enforce hardware secure window (blocks screen capture / screen recording) & immersive fullscreen
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Earbuds/Headset Disconnect Safety (Auto-pause when audio becomes noisy)
        try {
            noisyReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                        if (player != null && player.isPlaying()) {
                            player.pause();
                            playPauseBtn.setText("▶");
                            showDoubleTapFeedback("Paused • Audio Disconnected");
                        }
                    }
                }
            };
            registerReceiver(noisyReceiver, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        } catch (Exception ignored) {}
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        hideSystemBars();

        final String url = getIntent().getStringExtra("url");
        final String referer = getIntent().getStringExtra("referer");
        final String origin = getIntent().getStringExtra("origin");
        final String cookie = getIntent().getStringExtra("cookie");
        final String title = getIntent().getStringExtra("title");
        final String sourceName = getIntent().getStringExtra("sourceName");
        final String subtitlesJson = getIntent().getStringExtra("subtitlesJson");
        final String serversJson = getIntent().getStringExtra("serversJson");
        final String nextEpisodeJson = getIntent().getStringExtra("nextEpisodeJson");
        final String recommendationsJson = getIntent().getStringExtra("recommendationsJson");
        isMovie = getIntent().getBooleanExtra("isMovie", false);
        pendingSeekMs = getIntent().getLongExtra("resumeMs", 0);
        introStartMs = getIntent().getLongExtra("introStartMs", 0);
        introEndMs = getIntent().getLongExtra("introEndMs", isMovie ? 0 : 85000);
        hasIntro = !isMovie && introEndMs > introStartMs;

        if (nextEpisodeJson != null && !nextEpisodeJson.isEmpty()) {
            try {
                nextEpisodeObj = new JSONObject(nextEpisodeJson);
            } catch (Exception ignored) {}
        }
        if (recommendationsJson != null && !recommendationsJson.isEmpty()) {
            try {
                recommendationsArr = new JSONArray(recommendationsJson);
            } catch (Exception ignored) {}
        }
        if (sourceName != null && !sourceName.isEmpty()) currentSourceName = sourceName;
        currentUrl = url;

        // Parse Servers JSON
        if (serversJson != null && !serversJson.isEmpty()) {
            try {
                JSONArray sArr = new JSONArray(serversJson);
                for (int i = 0; i < sArr.length(); i++) {
                    JSONObject sObj = sArr.getJSONObject(i);
                    ServerItem item = new ServerItem();
                    item.id = sObj.optString("id");
                    item.name = sObj.optString("name");
                    item.url = sObj.optString("url");
                    if (item.url != null && !item.url.isEmpty()) {
                        serverList.add(item);
                    }
                }
            } catch (Exception ignored) {}
        }

        // Parse Subtitles JSON
        if (subtitlesJson != null && !subtitlesJson.isEmpty()) {
            try {
                JSONArray arr = new JSONArray(subtitlesJson);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject s = arr.getJSONObject(i);
                    SubtitleTrackOption opt = new SubtitleTrackOption();
                    opt.url = s.optString("url");
                    opt.label = s.optString("label", "English");
                    opt.lang = s.optString("lang", "en");
                    if (opt.url != null && !opt.url.isEmpty()) {
                        subtitleOptions.add(opt);
                    }
                }
                Log.d(TAG, "Parsed " + subtitleOptions.size() + " subtitle options");
            } catch (Exception e) {
                Log.w(TAG, "Error parsing subtitles: " + e.getMessage());
            }
        }

        if (url == null || url.isEmpty()) {
            Log.e(TAG, "No stream URL provided");
            finish();
            return;
        }

        // 1. Root Layout
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setClipChildren(false);
        root.setClipToPadding(false);

        // 2. Player View (Placed strictly in the background layer)
        playerView = new PlayerView(this);
        playerView.setUseController(false);
        playerView.setResizeMode(sFitMode);
        root.addView(playerView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Enforce SurfaceView hardware layer is behind all overlays
        View surfaceView = playerView.getVideoSurfaceView();
        if (surfaceView instanceof SurfaceView) {
            ((SurfaceView) surfaceView).setZOrderMediaOverlay(false);
            ((SurfaceView) surfaceView).setZOrderOnTop(false);
        }

        // 3. Dedicated High-Contrast Subtitle View (Renders on top of video, below touch controls)
        hudSubtitleView = new SubtitleView(this);
        hudSubtitleView.setFixedTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        CaptionStyleCompat captionStyle = new CaptionStyleCompat(
                Color.WHITE,
                0x99000000,
                Color.TRANSPARENT,
                CaptionStyleCompat.EDGE_TYPE_OUTLINE,
                Color.BLACK,
                Typeface.DEFAULT_BOLD
        );
        hudSubtitleView.setStyle(captionStyle);
        hudSubtitleView.setBottomPaddingFraction(0.14f);
        hudSubtitleView.setElevation(dp(15));
        hudSubtitleView.setZ(dp(15));
        root.addView(hudSubtitleView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // 4. Build Cinema HUD Overlay
        buildCinemaHud(root, title != null && !title.isEmpty() ? title : "HPRIME Cinema");

        // 4.1 Build Next Episode Auto-Play Floating Countdown Card
        buildNextEpisodeCountdownCard(root);

        // 4.2 Build Post-Play End Screen Overlay
        buildPostPlayOverlay(root);

        // 5. Gesture Layer (Double tap left/right seek + Single tap toggle HUD)
        setupGestures(root);

        setContentView(root);

        // 6. Network Drop & Auto-Recovery Monitor
        setupNetworkMonitor();

        // 7. Initialize ExoPlayer with HLS, ABR, & Headers
        initPlayer(url, referer, origin, cookie);
    }

    private void setupNetworkMonitor() {
        try {
            connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (connectivityManager == null) return;

            NetworkRequest request = new NetworkRequest.Builder()
                    .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    .build();

            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onLost(@NonNull Network network) {
                    mainHandler.post(() -> {
                        isNetworkOffline = true;
                        showNetworkPill("⚠️ Connection lost • Waiting for network...", COLOR_PRIMARY_RED, false);
                    });
                }

                @Override
                public void onAvailable(@NonNull Network network) {
                    mainHandler.post(() -> {
                        if (isNetworkOffline) {
                            isNetworkOffline = false;
                            showNetworkPill("✓ Reconnected • Resuming playback...", 0xFF2E7D32, true);
                            if (player != null) {
                                player.prepare();
                                player.play();
                            }
                        }
                    });
                }
            };

            connectivityManager.registerNetworkCallback(request, networkCallback);
        } catch (Exception e) {
            Log.w(TAG, "Could not register network monitor: " + e.getMessage());
        }
    }

    private void showNetworkPill(String message, int bgColor, boolean autoHide) {
        if (networkPill == null) return;
        networkPill.setText(message);
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(bgColor);
        gd.setCornerRadius(dp(20));
        gd.setStroke(dp(1), 0x44FFFFFF);
        networkPill.setBackground(gd);
        networkPill.setVisibility(View.VISIBLE);
        networkPill.setAlpha(1f);

        if (autoHide) {
            mainHandler.postDelayed(() -> {
                if (!isNetworkOffline && networkPill != null) {
                    networkPill.animate().alpha(0f).setDuration(400).withEndAction(() -> networkPill.setVisibility(View.GONE)).start();
                }
            }, 2500);
        }
    }

    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );
    }

    // --- UI BUILDER ---
    private void buildCinemaHud(FrameLayout root, String mediaTitle) {
        hudOverlay = new FrameLayout(this);
        hudOverlay.setLayoutParams(new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        hudOverlay.setElevation(dp(20));
        hudOverlay.setZ(dp(20));
        hudOverlay.setClipChildren(false);

        // Top Gradient Shadow Vignette
        View topVignette = new View(this);
        GradientDrawable topGrad = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xCC000000, 0x88000000, 0x00000000}
        );
        topVignette.setBackground(topGrad);
        hudOverlay.addView(topVignette, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(120), Gravity.TOP
        ));

        // Bottom Gradient Shadow Vignette
        View bottomVignette = new View(this);
        GradientDrawable bottomGrad = new GradientDrawable(
                GradientDrawable.Orientation.BOTTOM_TOP,
                new int[]{0xEE000000, 0x99000000, 0x00000000}
        );
        bottomVignette.setBackground(bottomGrad);
        hudOverlay.addView(bottomVignette, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(140), Gravity.BOTTOM
        ));

        // --- TOP HEADER ---
        topHeader = new LinearLayout(this);
        topHeader.setOrientation(LinearLayout.HORIZONTAL);
        topHeader.setElevation(dp(25));
        topHeader.setZ(dp(25));
        topHeader.setPadding(dp(16), dp(16), dp(16), dp(16));

        // Back Button (Prominent circular glass button)
        TextView backBtn = new TextView(this);
        backBtn.setText("❮");
        backBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        backBtn.setTextColor(Color.WHITE);
        backBtn.setGravity(Gravity.CENTER);
        backBtn.setBackground(glassCircle(dp(44)));
        backBtn.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            reportPlaybackResult("closed", "User closed player");
            finish();
        });
        LinearLayout.LayoutParams backLp = new LinearLayout.LayoutParams(dp(44), dp(44));
        backLp.rightMargin = dp(14);
        topHeader.addView(backBtn, backLp);

        // Title Info
        LinearLayout titleBox = new LinearLayout(this);
        titleBox.setOrientation(LinearLayout.VERTICAL);
        titleBox.setGravity(Gravity.CENTER_VERTICAL);

        titleView = new TextView(this);
        titleView.setText(mediaTitle);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setMaxLines(1);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        titleBox.addView(titleView);

        subtitleView = new TextView(this);
        subtitleView.setText("Native 4K Player • " + currentSourceName);
        subtitleView.setTextColor(0xAAFFFFFF);
        subtitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        subtitleView.setMaxLines(1);
        titleBox.addView(subtitleView);

        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.0f);
        topHeader.addView(titleBox, titleLp);

        // Action Chips: Server Switcher, Captions CC, Aspect Ratio, Stream Quality
        serverBtn = createGlassChip("⚡ " + currentSourceName, v -> showServersDialog());
        audioBtn = createGlassChip("Audio", v -> showAudioDialog());
        captionBtn = createGlassChip("CC", v -> showSubtitlesDialog());
        fitBtn = createGlassChip(fitLabel(sFitMode), v -> showFitDialog());
        qualityBtn = createGlassChip("Auto", v -> showQualityDialog());
        pipBtn = createGlassChip("⧉ PiP", v -> enterPipMode());

        if (!serverList.isEmpty()) {
            topHeader.addView(serverBtn, chipLp());
        }
        topHeader.addView(audioBtn, chipLp());
        topHeader.addView(captionBtn, chipLp());
        topHeader.addView(fitBtn, chipLp());
        topHeader.addView(qualityBtn, chipLp());
        topHeader.addView(pipBtn, chipLp());
        FrameLayout.LayoutParams topLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP
        );
        hudOverlay.addView(topHeader, topLp);

        // --- CENTER CONTROLS (Rewind 10s, Play/Pause, Forward 10s) ---
        centerControls = new LinearLayout(this);
        centerControls.setOrientation(LinearLayout.HORIZONTAL);
        centerControls.setGravity(Gravity.CENTER);
        centerControls.setElevation(dp(25));
        centerControls.setZ(dp(25));
        TextView rewindBtn = createCircleButton("↺10", dp(54), 16, v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            seekRelative(-10000);
        });

        playPauseBtn = createCircleButton("❚❚", dp(68), 24, v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            togglePlayPause();
        });
        playPauseBtn.setBackground(accentCircle(dp(68)));

        TextView forwardBtn = createCircleButton("10↻", dp(54), 16, v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            seekRelative(10000);
        });

        LinearLayout.LayoutParams centerBtnLp = new LinearLayout.LayoutParams(dp(54), dp(54));
        centerBtnLp.setMargins(dp(28), 0, dp(28), 0);

        bottomBar = new LinearLayout(this);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER_VERTICAL);
        bottomBar.setPadding(dp(20), 0, dp(20), dp(16));
        bottomBar.setElevation(dp(25));
        bottomBar.setZ(dp(25));
        timeCurrentView = new TextView(this);
        timeCurrentView.setText("00:00");
        timeCurrentView.setTextColor(Color.WHITE);
        timeCurrentView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        timeCurrentView.setTypeface(Typeface.MONOSPACE);
        bottomBar.addView(timeCurrentView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        timeSeekBar = new SeekBar(this);
        timeSeekBar.setMax(1000);
        timeSeekBar.setProgressTintList(ColorStateList.valueOf(COLOR_PRIMARY_RED));
        timeSeekBar.setSecondaryProgressTintList(ColorStateList.valueOf(0x66FFFFFF));
        timeSeekBar.setProgressBackgroundTintList(ColorStateList.valueOf(0x33FFFFFF));
        timeSeekBar.setThumbTintList(ColorStateList.valueOf(COLOR_PRIMARY_RED));
        timeSeekBar.setPadding(dp(12), dp(12), dp(12), dp(12));

        timeSeekBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                if (fromUser && player != null && player.getDuration() > 0) {
                    long targetMs = (player.getDuration() * progress) / 1000;
                    timeCurrentView.setText(formatDuration(targetMs));
                }
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
                isUserSeeking = true;
                resetHudTimeout();
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
                if (player != null && player.getDuration() > 0) {
                    long targetMs = (player.getDuration() * seekBar.getProgress()) / 1000;
                    player.seekTo(targetMs);
                }
                isUserSeeking = false;
                resetHudTimeout();
            }
        });

        LinearLayout.LayoutParams seekLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.0f);
        seekLp.setMargins(dp(10), 0, dp(10), 0);
        bottomBar.addView(timeSeekBar, seekLp);

        timeDurationView = new TextView(this);
        timeDurationView.setText("00:00");
        timeDurationView.setTextColor(0xAAFFFFFF);
        timeDurationView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        timeDurationView.setTypeface(Typeface.MONOSPACE);
        bottomBar.addView(timeDurationView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        FrameLayout.LayoutParams bottomLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM
        );
        hudOverlay.addView(bottomBar, bottomLp);

        // Double Tap Toast Pill
        doubleTapFeedback = new TextView(this);
        doubleTapFeedback.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        doubleTapFeedback.setTextColor(Color.WHITE);
        doubleTapFeedback.setTypeface(Typeface.DEFAULT_BOLD);
        doubleTapFeedback.setPadding(dp(20), dp(10), dp(20), dp(10));
        doubleTapFeedback.setBackground(glassPill());
        doubleTapFeedback.setVisibility(View.GONE);
        FrameLayout.LayoutParams dtLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER
        );
        dtLp.bottomMargin = dp(80);
        hudOverlay.addView(doubleTapFeedback, dtLp);

        // Network Status Pill (Offline / Reconnecting)
        networkPill = new TextView(this);
        networkPill.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        networkPill.setTextColor(Color.WHITE);
        networkPill.setTypeface(Typeface.DEFAULT_BOLD);
        networkPill.setPadding(dp(16), dp(8), dp(16), dp(8));
        networkPill.setVisibility(View.GONE);
        FrameLayout.LayoutParams netLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL
        );
        netLp.topMargin = dp(75);
        hudOverlay.addView(networkPill, netLp);

        // Centered Cinema Buffering Spinner
        bufferingSpinner = new ProgressBar(this);
        bufferingSpinner.setIndeterminate(true);
        bufferingSpinner.setIndeterminateTintList(ColorStateList.valueOf(0xFFE50914));
        FrameLayout.LayoutParams spinLp = new FrameLayout.LayoutParams(
                dp(56), dp(56), Gravity.CENTER
        );
        // Skip Intro Button (Glass pill positioned at bottom-right above scrubber)
        skipIntroBtn = createGlassChip("Skip Intro ❯❯", v -> skipIntro());
        skipIntroBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        skipIntroBtn.setElevation(dp(30));
        skipIntroBtn.setZ(dp(30));
        skipIntroBtn.setVisibility(View.GONE);
        FrameLayout.LayoutParams skipLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END
        );
        skipLp.bottomMargin = dp(68);
        skipLp.rightMargin = dp(24);
        hudOverlay.addView(skipIntroBtn, skipLp);
        hudOverlay.addView(bufferingSpinner, spinLp);
        bufferingSpinner.setVisibility(View.GONE);

        root.addView(hudOverlay);
        resetHudTimeout();
    }

    // --- GESTURES & INTERACTION ---
    private void setupGestures(FrameLayout root) {
        final GestureDetector gestureDetector = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onSingleTapConfirmed(MotionEvent e) {
                toggleHud();
                return true;
            }

            @Override
            public boolean onDoubleTap(MotionEvent e) {
                float width = root.getWidth();
                if (width <= 0) return false;

                if (e.getX() < width / 2) {
                    seekRelative(-10000);
                    showDoubleTapFeedback("↺ -10s");
                } else {
                    seekRelative(10000);
                    showDoubleTapFeedback("+10s ↻");
                }
                return true;
            }
        });

        root.setOnTouchListener((v, event) -> {
            gestureDetector.onTouchEvent(event);
            return true;
        });
    }

    private void toggleHud() {
        if (isHudVisible) {
            hideHud();
        } else {
            showHud();
        }
    }

    private void showHud() {
        isHudVisible = true;
        hudOverlay.bringToFront();
        hudOverlay.animate().alpha(1f).setDuration(200).withStartAction(() -> hudOverlay.setVisibility(View.VISIBLE)).start();
        hideSystemBars();
        resetHudTimeout();
    }

    private void hideHud() {
        if (isUserSeeking) return;
        isHudVisible = false;
        hudOverlay.animate().alpha(0f).setDuration(250).withEndAction(() -> hudOverlay.setVisibility(View.GONE)).start();
        hideSystemBars();
    }

    private void resetHudTimeout() {
        mainHandler.removeCallbacks(hideHudRunnable);
        if (isHudVisible && player != null && player.isPlaying()) {
            mainHandler.postDelayed(hideHudRunnable, HUD_TIMEOUT_MS);
        }
    }

    private void showDoubleTapFeedback(String text) {
        doubleTapFeedback.setText(text);
        doubleTapFeedback.setVisibility(View.VISIBLE);
        doubleTapFeedback.setAlpha(1f);
        doubleTapFeedback.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        doubleTapFeedback.animate().alpha(0f).setDuration(600).setStartDelay(400).withEndAction(() -> doubleTapFeedback.setVisibility(View.GONE)).start();
    }
    private void skipIntro() {
        if (player == null) return;
        player.seekTo(introEndMs);
        showDoubleTapFeedback("Skipped Intro ❯❯");
        if (skipIntroBtn != null) {
            skipIntroBtn.animate().alpha(0f).scaleX(0.92f).scaleY(0.92f).setDuration(160).withEndAction(() -> skipIntroBtn.setVisibility(View.GONE)).start();
        }
    }

    private void togglePlayPause() {
        if (player == null) return;
        if (player.isPlaying()) {
            player.pause();
            playPauseBtn.setText("▶");
            mainHandler.removeCallbacks(hideHudRunnable);
        } else {
            player.play();
            playPauseBtn.setText("❚❚");
            resetHudTimeout();
        }
    }

    private void seekRelative(long deltaMs) {
        if (player == null) return;
        long current = player.getCurrentPosition();
        long target = Math.max(0, Math.min(player.getDuration(), current + deltaMs));
        player.seekTo(target);
        updateTimelineProgress();
        renderActiveSubtitles();
        resetHudTimeout();
    }

    private void updateTimelineProgress() {
        if (player == null || isUserSeeking) return;
        long pos = player.getCurrentPosition();
        long dur = player.getDuration();
        long buffered = player.getBufferedPosition();

        if (dur > 0) {
            int progress = (int) ((pos * 1000) / dur);
            int bufferProg = (int) ((buffered * 1000) / dur);
            timeSeekBar.setProgress(progress);
            timeSeekBar.setSecondaryProgress(bufferProg);
            timeCurrentView.setText(formatDuration(pos));
            timeDurationView.setText(formatDuration(dur));
            // Trigger Skip Intro Button during episode intro window
            if (hasIntro && pos >= introStartMs && pos < introEndMs) {
                if (skipIntroBtn != null && skipIntroBtn.getVisibility() != View.VISIBLE) {
                    skipIntroBtn.setVisibility(View.VISIBLE);
                    skipIntroBtn.setAlpha(0f);
                    skipIntroBtn.setScaleX(0.92f);
                    skipIntroBtn.setScaleY(0.92f);
                    skipIntroBtn.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(220).start();
                }
            } else {
                if (skipIntroBtn != null && skipIntroBtn.getVisibility() == View.VISIBLE && skipIntroBtn.getAlpha() > 0.5f) {
                    skipIntroBtn.animate().alpha(0f).scaleX(0.92f).scaleY(0.92f).setDuration(160).withEndAction(() -> skipIntroBtn.setVisibility(View.GONE)).start();
                }
            }

            // Trigger Next Episode Card in last 3 minutes (180s) of TV episode
            if (!isMovie && nextEpisodeObj != null && !userDismissedNextEp && !isCountdownActive) {
                if (dur > 60000 && (dur - pos) <= 180000) {
                    showNextEpisodeCard();
                }
            }
        }
    }

    private void renderActiveSubtitles() {
        if (hudSubtitleView == null) return;
        if (selectedSubtitleIndex == 0 || activeCuesList.isEmpty() || player == null) {
            hudSubtitleView.setCues(new ArrayList<>());
            return;
        }

        long curMs = player.getCurrentPosition() + subtitleOffsetMs;
        List<Cue> currentCues = new ArrayList<>();
        for (SrtCue cue : activeCuesList) {
            if (curMs >= cue.startMs && curMs <= cue.endMs) {
                currentCues.add(new Cue.Builder().setText(cue.text).build());
            }
        }
        hudSubtitleView.setCues(currentCues);
    }

    // --- PLAYER INIT & ABR PLAYBACK LOGIC ---
    private void initPlayer(String url, String referer, String origin, String cookie) {
        Map<String, String> props = new HashMap<>();
        if (referer != null && !referer.isEmpty()) props.put("Referer", referer);
        if (origin != null && !origin.isEmpty()) props.put("Origin", origin);
        if (cookie != null && !cookie.isEmpty()) props.put("Cookie", cookie);

        DefaultHttpDataSource.Factory httpFactory = new DefaultHttpDataSource.Factory()
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(30000)
                .setAllowCrossProtocolRedirects(true)
                .setUserAgent("Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36")
                .setDefaultRequestProperties(props);

        ResolvingDataSource.Factory resolvingFactory = new ResolvingDataSource.Factory(
                httpFactory,
                new ResolvingDataSource.Resolver() {
                    @Override
                    public DataSpec resolveDataSpec(DataSpec dataSpec) {
                        Uri uri = dataSpec.uri;
                        if (uri != null) {
                            String uriStr = uri.toString();
                            if (uriStr.startsWith("hprime://stream/") || uriStr.startsWith("hp://") || uriStr.contains("hp_enc_")) {
                                String resolvedUrl = NativeSecurityCore.decryptStreamToken(uriStr);
                                if (resolvedUrl != null && !resolvedUrl.isEmpty() && resolvedUrl.startsWith("http")) {
                                    Map<String, String> headers = new HashMap<>();
                                    if (referer != null && !referer.isEmpty()) headers.put("Referer", referer);
                                    if (origin != null && !origin.isEmpty()) headers.put("Origin", origin);
                                    if (cookie != null && !cookie.isEmpty()) headers.put("Cookie", cookie);

                                    return dataSpec.buildUpon()
                                            .setUri(Uri.parse(resolvedUrl))
                                            .setHttpRequestHeaders(headers)
                                            .build();
                                }
                            }
                        }
                        return dataSpec;
                    }
                }
        );
        currentDataSourceFactory = resolvingFactory;
        // Dynamic Bandwidth Meter for smooth network-based Adaptive Bitrate (ABR)
        bandwidthMeter = new DefaultBandwidthMeter.Builder(this)
                .setResetOnNetworkTypeChange(true)
                .build();

        AdaptiveTrackSelection.Factory adaptiveTrackSelectionFactory =
                new AdaptiveTrackSelection.Factory(
                        1000, // minDurationForQualityIncreaseMs (1s of stable bandwidth)
                        2000, // maxDurationForQualityDecreaseMs (drop fast within 2s if bandwidth drops)
                        2000,
                        0.75f // bandwidthFraction (75% bandwidth headroom)
                );

        trackSelector = new DefaultTrackSelector(this, adaptiveTrackSelectionFactory);
        // Default safe ceiling: 1080p for instant buffering, video is guaranteed to play
        trackSelector.setParameters(
                trackSelector.buildUponParameters()
                        .setMaxVideoSize(1920, 1080)
                        .setMaxVideoFrameRate(60)
                        .setExceedVideoConstraintsIfNecessary(true)
                        .setExceedRendererCapabilitiesIfNecessary(false)
                        .setAllowVideoMixedMimeTypeAdaptiveness(true)
        );

        DefaultLoadControl loadControl = new DefaultLoadControl.Builder()
                .setBufferDurationsMs(
                        15000, // minBufferMs: 15s forward buffer cushion
                        50000, // maxBufferMs: 50s max buffer cap
                        2000,  // bufferForPlaybackMs: 2s fast initial playback
                        5000   // bufferForPlaybackAfterRebufferMs: 5s smooth resumption
                )
                .setBackBuffer(15000, true) // Retain 15s in RAM for 0ms instant 10s rewinds
                .setPrioritizeTimeOverSizeThresholds(true)
                .build();

        DefaultRenderersFactory renderersFactory = new DefaultRenderersFactory(this)
                .setEnableDecoderFallback(true);

        player = new ExoPlayer.Builder(this, renderersFactory)
                .setTrackSelector(trackSelector)
                .setBandwidthMeter(bandwidthMeter)
                .setLoadControl(loadControl)
                .setSeekBackIncrementMs(10000)
                .setSeekForwardIncrementMs(10000)
                .build();

        MediaItem mediaItem = new MediaItem.Builder().setUri(url).build();
        HlsMediaSource.Factory hlsFactory = new HlsMediaSource.Factory(resolvingFactory);
        player.setMediaSource(hlsFactory.createMediaSource(mediaItem));
        playerView.setPlayer(player);

        // Fallback for native embedded tracks
        player.addListener(new Player.Listener() {
            @Override
            public void onCues(CueGroup cueGroup) {
                if (selectedSubtitleIndex > 0 && activeCuesList.isEmpty() && hudSubtitleView != null) {
                    hudSubtitleView.setCues(cueGroup.cues);
                }
            }

            @Override
            public void onPlaybackStateChanged(int state) {
                if (state == Player.STATE_BUFFERING) {
                    if (bufferingSpinner != null) bufferingSpinner.setVisibility(View.VISIBLE);
                } else if (state == Player.STATE_READY) {
                    if (bufferingSpinner != null) bufferingSpinner.setVisibility(View.GONE);
                    logTrackState();
                    if (pendingSeekMs > 0) {
                        player.seekTo(pendingSeekMs);
                        pendingSeekMs = 0;
                    }
                    updateTimelineProgress();
                } else if (state == Player.STATE_ENDED) {
                    if (bufferingSpinner != null) bufferingSpinner.setVisibility(View.GONE);
                    showPostPlayOverlay();
                }
            }

            @Override
            public void onTracksChanged(Tracks tracks) {
                refreshQualityUi();
            }

            @Override
            public void onVideoSizeChanged(VideoSize videoSize) {
                int w = videoSize.width, h = videoSize.height;
                if (h > 0) {
                    lastVideoHeight = h;
                    updateQualityButtonText();
                }
            }

            @Override
            public void onPlayerError(PlaybackException error) {
                Log.e(TAG, "Playback error code=" + error.getErrorCodeName() + " msg=" + error.getMessage());
                // Handle decoder capability failure (e.g. 4K forced on a 1080p hardware chip)
                if (error.errorCode == PlaybackException.ERROR_CODE_DECODER_INIT_FAILED) {
                    Log.w(TAG, "Decoder init failed -> clamping to 1080p hardware max");
                    showNetworkPill("⚠️ Clamped to 1080p", COLOR_PRIMARY_RED, false);
                    if (player != null) {
                        player.setTrackSelectionParameters(
                                player.getTrackSelectionParameters().buildUpon()
                                        .clearOverrides()
                                        .setMaxVideoSize(1920, 1080)
                                        .setMaxVideoFrameRate(60)
                                        .build());
                        updateQualityButtonText();
                        long currentPos = player.getCurrentPosition();
                        player.stop();
                        player.seekTo(currentPos > 0 ? currentPos : 0);
                        player.prepare();
                        player.play();
                    }
                    return;
                }
                // Handle retry on transient network errors
                if (error.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED ||
                    error.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT) {
                    showNetworkPill("⚠️ Network timeout • Auto-retrying stream...", COLOR_PRIMARY_RED, false);
                    mainHandler.postDelayed(() -> {
                        if (player != null) {
                            player.prepare();
                            player.play();
                        }
                    }, 2000);
                    return;
                }
                reportPlaybackResult("error", error.getMessage());
            }

            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                playPauseBtn.setText(isPlaying ? "❚❚" : "▶");
                if (isPlaying) {
                    if (!playbackStarted) {
                        playbackStarted = true;
                        reportPlaybackResult("started", "");
                    }
                    mainHandler.post(updateProgressRunnable);
                    resetHudTimeout();
                } else {
                    mainHandler.removeCallbacks(updateProgressRunnable);
                    mainHandler.removeCallbacks(hideHudRunnable);
                }
            }
        });

        player.setPlayWhenReady(true);
        player.prepare();

        playHandlerPostTimeout();
    }

    private void playHandlerPostTimeout() {
        mainHandler.postDelayed(() -> {
            if (!playbackStarted && !playbackResultReported) {
                Log.w(TAG, "Playback did not start in time");
                reportPlaybackResult("error", "Playback did not start within " + (START_TIMEOUT_MS / 1000) + " seconds");
            }
        }, START_TIMEOUT_MS);
    }

    // --- SERVER SWITCHER DIALOG ---
    private void showServersDialog() {
        if (serverList.isEmpty()) {
            Toast.makeText(this, "Active Server: " + currentSourceName, Toast.LENGTH_SHORT).show();
            return;
        }
        final String[] names = new String[serverList.size()];
        int selectedIdx = 0;
        for (int i = 0; i < serverList.size(); i++) {
            names[i] = serverList.get(i).name;
            if (serverList.get(i).url != null && serverList.get(i).url.equals(currentUrl)) {
                selectedIdx = i;
            }
        }

        new AlertDialog.Builder(this)
                .setTitle("Select Stream Server (Jupiter Moons)")
                .setSingleChoiceItems(names, selectedIdx, (dialog, which) -> {
                    ServerItem chosen = serverList.get(which);
                    if (chosen.url != null && !chosen.url.isEmpty() && !chosen.url.equals(currentUrl)) {
                        switchServer(chosen);
                    }
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void switchServer(ServerItem server) {
        if (player == null || currentDataSourceFactory == null) return;
        long pos = player.getCurrentPosition();
        currentUrl = server.url;
        currentSourceName = server.name;
        subtitleView.setText("Native 4K Player • " + currentSourceName);
        serverBtn.setText("⚡ " + currentSourceName);
        Toast.makeText(this, "Switched to " + server.name, Toast.LENGTH_SHORT).show();

        MediaItem mediaItem = new MediaItem.Builder().setUri(server.url).build();
        HlsMediaSource.Factory hlsFactory = new HlsMediaSource.Factory(currentDataSourceFactory);
        player.setMediaSource(hlsFactory.createMediaSource(mediaItem));
        player.prepare();
        player.seekTo(pos);
        player.play();
    }

    // --- SUBTITLES DIALOG ---
    private void showSubtitlesDialog() {
        if (subtitleOptions.isEmpty()) {
            showNativeSubtitlesFallback();
            return;
        }

        final String[] labels = new String[subtitleOptions.size() + 1];
        labels[0] = "Off";
        for (int i = 0; i < subtitleOptions.size(); i++) {
            labels[i + 1] = subtitleOptions.get(i).label;
        }

        new AlertDialog.Builder(this)
                .setTitle("Subtitles / Closed Captions")
                .setSingleChoiceItems(labels, selectedSubtitleIndex, (dialog, which) -> {
                    selectedSubtitleIndex = which;
                    if (which == 0) {
                        activeCuesList.clear();
                        if (hudSubtitleView != null) hudSubtitleView.setCues(new ArrayList<>());
                        captionBtn.setText("CC");
                        Toast.makeText(this, "Subtitles Off", Toast.LENGTH_SHORT).show();
                    } else {
                        SubtitleTrackOption chosen = subtitleOptions.get(which - 1);
                        captionBtn.setText("CC: " + chosen.label);
                        Toast.makeText(this, "Loading " + chosen.label + " subtitles...", Toast.LENGTH_SHORT).show();
                        loadAndParseSubtitle(chosen);
                    }
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNeutralButton("Sync (±0.5s)", (d, w) -> {
                    showSubtitleSyncDialog();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void showSubtitleSyncDialog() {
        final String[] offsetLabels = {
                "-2.0s (Earlier)",
                "-1.0s",
                "-0.5s",
                "0.0s (Default / Reset)",
                "+0.5s",
                "+1.0s",
                "+2.0s (Later)"
        };
        final long[] offsets = { -2000, -1000, -500, 0, 500, 1000, 2000 };
        int selected = 3;
        for (int i = 0; i < offsets.length; i++) {
            if (offsets[i] == subtitleOffsetMs) selected = i;
        }

        new AlertDialog.Builder(this)
                .setTitle("Subtitle Sync Timing")
                .setSingleChoiceItems(offsetLabels, selected, (dialog, which) -> {
                    subtitleOffsetMs = offsets[which];
                    String label = offsetLabels[which];
                    Toast.makeText(this, "Subtitle Offset: " + label, Toast.LENGTH_SHORT).show();
                    renderActiveSubtitles();
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Back", (dialog, which) -> showSubtitlesDialog())
                .show();
    }

    private void showNativeSubtitlesFallback() {
        if (player == null) return;
        Tracks tracks = player.getCurrentTracks();
        final List<Tracks.Group> textGroups = new ArrayList<>();
        final List<String> labels = new ArrayList<>();
        labels.add("Off");
        int selectedIdx = 0;
        int currentIndex = 1;

        for (Tracks.Group group : tracks.getGroups()) {
            if (group.getType() != C.TRACK_TYPE_TEXT) continue;
            for (int i = 0; i < group.length; i++) {
                Format f = group.getTrackFormat(i);
                String lang = f.language != null ? new Locale(f.language).getDisplayLanguage() : "Subtitles " + currentIndex;
                String label = f.label != null && !f.label.isEmpty() ? f.label : lang;
                labels.add(label);
                if (group.isTrackSelected(i)) selectedIdx = currentIndex;
                currentIndex++;
            }
            textGroups.add(group);
        }

        if (labels.size() <= 1) {
            Toast.makeText(this, "No subtitle tracks available for this title", Toast.LENGTH_SHORT).show();
            return;
        }

        new AlertDialog.Builder(this)
                .setTitle("Subtitles (Embedded)")
                .setSingleChoiceItems(labels.toArray(new String[0]), selectedIdx, (dialog, which) -> {
                    if (which == 0) {
                        player.setTrackSelectionParameters(
                                player.getTrackSelectionParameters().buildUpon()
                                        .clearOverridesOfType(C.TRACK_TYPE_TEXT)
                                        .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
                                        .build());
                        captionBtn.setText("CC");
                    } else {
                        int trackOffset = which - 1;
                        int count = 0;
                        for (Tracks.Group group : textGroups) {
                            if (trackOffset < count + group.length) {
                                int trackInGroup = trackOffset - count;
                                player.setTrackSelectionParameters(
                                        player.getTrackSelectionParameters().buildUpon()
                                                .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
                                                .setOverrideForType(new TrackSelectionOverride(group.getMediaTrackGroup(), trackInGroup))
                                                .build());
                                captionBtn.setText("CC: " + labels.get(which));
                                break;
                            }
                            count += group.length;
                        }
                    }
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void loadAndParseSubtitle(SubtitleTrackOption track) {
        new Thread(() -> {
            try {
                File subFile = downloadOrExtractSubtitle(track.url, track.lang);
                if (subFile != null && subFile.exists()) {
                    List<SrtCue> parsedCues = parseSrtOrVttFile(subFile);
                    mainHandler.post(() -> {
                        activeCuesList.clear();
                        activeCuesList.addAll(parsedCues);
                        Log.d(TAG, "Loaded " + parsedCues.size() + " subtitle cues for " + track.label);
                        renderActiveSubtitles();
                    });
                }
            } catch (Exception e) {
                Log.w(TAG, "Failed to load subtitle for " + track.label + ": " + e.getMessage());
            }
        }).start();
    }

    private File downloadOrExtractSubtitle(String subUrl, String lang) {
        try {
            File cacheDir = new File(getCacheDir(), "subtitles");
            if (!cacheDir.exists()) cacheDir.mkdirs();

            String filename = "sub_" + Math.abs(subUrl.hashCode()) + "_" + lang + ".srt";
            File outFile = new File(cacheDir, filename);

            if (outFile.exists() && outFile.length() > 0) {
                return outFile;
            }

            URL u = new URL(subUrl);
            HttpURLConnection conn = (HttpURLConnection) u.openConnection();
            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 15; moto g45 5G)");
            conn.setRequestProperty("Accept", "*/*");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);

            java.io.InputStream rawIn = conn.getInputStream();
            java.io.BufferedInputStream bis = new java.io.BufferedInputStream(rawIn);
            bis.mark(8);
            byte[] magic = new byte[4];
            int readMagic = bis.read(magic);
            bis.reset();

            // Check for ZIP magic header (PK\x03\x04 -> 0x50, 0x4B, 0x03, 0x04)
            boolean isZip = (readMagic == 4 && magic[0] == 0x50 && magic[1] == 0x4B && magic[2] == 0x03 && magic[3] == 0x04)
                    || subUrl.contains(".zip") || subUrl.contains("subdl");

            if (isZip) {
                ZipInputStream zis = new ZipInputStream(bis);
                ZipEntry ze;
                boolean extracted = false;
                while ((ze = zis.getNextEntry()) != null) {
                    String entryName = ze.getName().toLowerCase();
                    if (entryName.endsWith(".srt") || entryName.endsWith(".vtt") || entryName.endsWith(".txt")) {
                        FileOutputStream fos = new FileOutputStream(outFile);
                        byte[] buffer = new byte[4096];
                        int len;
                        while ((len = zis.read(buffer)) > 0) {
                            fos.write(buffer, 0, len);
                        }
                        fos.close();
                        extracted = true;
                        break;
                    }
                }
                zis.close();
                if (!extracted) {
                    outFile.delete();
                }
            } else {
                FileOutputStream fos = new FileOutputStream(outFile);
                byte[] buffer = new byte[4096];
                int len;
                while ((len = bis.read(buffer)) > 0) {
                    fos.write(buffer, 0, len);
                }
                fos.close();
                bis.close();
            }

            if (outFile.exists() && outFile.length() > 0) {
                Log.d(TAG, "Downloaded & saved subtitle: " + outFile.getAbsolutePath() + " (" + outFile.length() + " bytes)");
                return outFile;
            }
        } catch (Exception e) {
            Log.w(TAG, "Download failed for " + lang + ": " + e.getMessage());
        }
        return null;
    }

    private List<SrtCue> parseSrtOrVttFile(File file) {
        List<SrtCue> list = new ArrayList<>();
        Pattern timePattern = Pattern.compile("((\\d{1,2}:)?\\d{2}:\\d{2}[,.]\\d{3})\\s*-->\\s*((\\d{1,2}:)?\\d{2}:\\d{2}[,.]\\d{3})");

        try (BufferedReader br = new BufferedReader(new InputStreamReader(new FileInputStream(file)))) {
            String line;
            SrtCue current = null;
            StringBuilder textBuf = new StringBuilder();

            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) {
                    if (current != null && textBuf.length() > 0) {
                        current.text = Html.fromHtml(textBuf.toString().trim());
                        list.add(current);
                        current = null;
                        textBuf.setLength(0);
                    }
                    continue;
                }

                Matcher m = timePattern.matcher(line);
                if (m.find()) {
                    if (current != null && textBuf.length() > 0) {
                        current.text = Html.fromHtml(textBuf.toString().trim());
                        list.add(current);
                        textBuf.setLength(0);
                    }

                    long start = parseTimeString(m.group(1));
                    long end = parseTimeString(m.group(3));

                    current = new SrtCue();
                    current.startMs = start;
                    current.endMs = end;
                } else if (current != null && !TextUtils.isDigitsOnly(line) && !line.startsWith("NOTE") && !line.startsWith("WEBVTT")) {
                    if (textBuf.length() > 0) textBuf.append("\n");
                    textBuf.append(line);
                }
            }

            if (current != null && textBuf.length() > 0) {
                current.text = Html.fromHtml(textBuf.toString().trim());
                list.add(current);
            }
        } catch (Exception e) {
            Log.w(TAG, "Error parsing subtitle file: " + e.getMessage());
        }
        return list;
    }

    private static long parseTimeString(String s) {
        if (s == null) return 0;
        try {
            s = s.trim().replace(',', '.');
            String[] parts = s.split(":");
            if (parts.length == 3) {
                long h = Long.parseLong(parts[0]);
                long m = Long.parseLong(parts[1]);
                double sec = Double.parseDouble(parts[2]);
                return (long) ((h * 3600 + m * 60 + sec) * 1000);
            } else if (parts.length == 2) {
                long m = Long.parseLong(parts[0]);
                double sec = Double.parseDouble(parts[1]);
                return (long) ((m * 60 + sec) * 1000);
            }
        } catch (Exception ignored) {}
        return 0;
    }

    // --- ENHANCED ASPECT RATIO FOR ALL DISPLAY TYPES ---
    private void showFitDialog() {
        if (playerView == null) return;
        final int[] modes = {
                AspectRatioFrameLayout.RESIZE_MODE_FIT,
                AspectRatioFrameLayout.RESIZE_MODE_ZOOM,
                AspectRatioFrameLayout.RESIZE_MODE_FILL
        };
        final String[] names = {
                "Fit (Original 16:9 Letterbox)",
                "Fill Screen (Crop & Zoom to Display)",
                "Stretch (Full Window Surface)"
        };
        int current = 0;
        for (int i = 0; i < modes.length; i++) if (modes[i] == sFitMode) current = i;

        new AlertDialog.Builder(this)
                .setTitle("Aspect Ratio & Screen Fit")
                .setSingleChoiceItems(names, current, (dialog, which) -> {
                    sFitMode = modes[which];
                    playerView.setResizeMode(sFitMode);
                    fitBtn.setText(fitLabel(sFitMode));
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }
    private void showQualityDialog() {
        if (player == null) return;
        refreshQualityUi();
        if (videoFormats.isEmpty()) {
            Toast.makeText(this, "Auto Resolution Active", Toast.LENGTH_SHORT).show();
            return;
        }

        final List<String> labels = new ArrayList<>();
        final List<Format> formatList = new ArrayList<>();

        labels.add("Auto (Optimal 720p • Dynamic ABR)");
        formatList.add(null);

        Format active = currentSelectedFormat();
        int currentSelection = 0;

        for (int i = 0; i < videoFormats.size(); i++) {
            Format f = videoFormats.get(i);
            formatList.add(f);
            String name = getResolutionName(f);
            String bitrateStr = f.bitrate > 0 ? (f.bitrate / 1000) + " kbps" : "";
            String label = name + (bitrateStr.isEmpty() ? "" : " • " + bitrateStr);

            labels.add(label);
            if (active != null && f.equals(active)) {
                currentSelection = i + 1;
            }
        }
        new AlertDialog.Builder(this)
                .setTitle("Stream Quality")
                .setSingleChoiceItems(labels.toArray(new String[0]), currentSelection, (dialog, which) -> {
                    if (which == 0) {
                        // Revert to default optimal 720p Auto
                        player.setTrackSelectionParameters(
                                player.getTrackSelectionParameters().buildUpon()
                                        .clearOverrides()
                                        .setMaxVideoSize(1280, 720)
                                        .build());
                        qualityBtn.setText("Auto (720p)");
                    } else {
                        Format chosen = formatList.get(which);
                        if (chosen != null) {
                            int w = chosen.width > 0 ? chosen.width : (int) (chosen.height * 16 / 9);

                            Tracks tracks = player.getCurrentTracks();
                            Tracks.Group targetGroup = null;
                            int targetIndex = -1;

                            for (Tracks.Group group : tracks.getGroups()) {
                                if (group.getType() != C.TRACK_TYPE_VIDEO) continue;
                                for (int k = 0; k < group.length; k++) {
                                    Format gf = group.getTrackFormat(k);
                                    if (gf.height == chosen.height) {
                                        targetGroup = group;
                                        targetIndex = k;
                                        break;
                                    }
                                }
                                if (targetGroup != null) break;
                            }

                            if (targetGroup != null && targetIndex >= 0) {
                                player.setTrackSelectionParameters(
                                        player.getTrackSelectionParameters().buildUpon()
                                                .clearOverrides()
                                                .setMaxVideoSize(Math.max(w, 3840), Math.max(chosen.height, 2160))
                                                .setOverrideForType(new TrackSelectionOverride(targetGroup.getMediaTrackGroup(), targetIndex))
                                                .build());
                                qualityBtn.setText(formatLabel(chosen));
                            }
                        }
                    }
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void logTrackState() {
        if (player == null) return;
        Format f = player.getVideoFormat();
        if (f != null) {
            Log.d(TAG, "STATE: READY videoFormat=" + f.height + "p@" + (f.bitrate / 1000) + "kbps");
        }
    }
    private void showAudioDialog() {
        if (player == null) return;
        Tracks tracks = player.getCurrentTracks();
        final List<String> labels = new ArrayList<>();
        final List<Tracks.Group> audioGroups = new ArrayList<>();
        final List<Integer> trackIndices = new ArrayList<>();

        int currentSelection = 0;
        int optionCounter = 0;

        for (Tracks.Group group : tracks.getGroups()) {
            if (group.getType() != C.TRACK_TYPE_AUDIO) continue;
            for (int i = 0; i < group.length; i++) {
                Format f = group.getTrackFormat(i);
                String lang = f.language != null ? f.language.toUpperCase(Locale.US) : "Default";
                String label = f.label != null && !f.label.isEmpty() ? f.label : ("Audio " + (optionCounter + 1) + " (" + lang + ")");
                int channels = f.channelCount;
                String channelStr = channels == 6 ? " • 5.1 Surround" : (channels == 2 ? " • Stereo" : "");

                labels.add(label + channelStr);
                audioGroups.add(group);
                trackIndices.add(i);

                if (group.isTrackSelected(i)) {
                    currentSelection = optionCounter;
                }
                optionCounter++;
            }
        }

        if (labels.isEmpty()) {
            Toast.makeText(this, "Default Stereo Audio Track Active", Toast.LENGTH_SHORT).show();
            return;
        }

        new AlertDialog.Builder(this)
                .setTitle("Audio Track / Language")
                .setSingleChoiceItems(labels.toArray(new String[0]), currentSelection, (dialog, which) -> {
                    Tracks.Group selectedGroup = audioGroups.get(which);
                    int selectedIndex = trackIndices.get(which);
                    player.setTrackSelectionParameters(
                            player.getTrackSelectionParameters().buildUpon()
                                    .setOverrideForType(new TrackSelectionOverride(selectedGroup.getMediaTrackGroup(), selectedIndex))
                                    .build());
                    if (audioBtn != null) {
                        String chosenLabel = labels.get(which);
                        audioBtn.setText(chosenLabel.length() > 10 ? chosenLabel.substring(0, 10) + "…" : chosenLabel);
                    }
                    dialog.dismiss();
                    resetHudTimeout();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void refreshQualityUi() {
        if (player == null || qualityBtn == null) return;
        videoFormats.clear();
        videoGroup = null;
        Tracks tracks = player.getCurrentTracks();
        for (Tracks.Group group : tracks.getGroups()) {
            if (group.getType() != C.TRACK_TYPE_VIDEO) continue;
            if (videoGroup == null) videoGroup = group;
            for (int i = 0; i < group.length; i++) {
                Format f = group.getTrackFormat(i);
                boolean exists = false;
                for (Format existing : videoFormats) {
                    if (existing.height == f.height) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    videoFormats.add(f);
                }
            }
        }
        videoFormats.sort((a, b) -> Integer.compare(b.height, a.height));
        updateQualityButtonText();
    }

    private void updateQualityButtonText() {
        if (qualityBtn == null) return;
        if (videoFormats.isEmpty()) {
            qualityBtn.setText("Auto (720p)");
            return;
        }
        Format active = currentSelectedFormat();
        if (active != null) {
            qualityBtn.setText(formatLabel(active));
        } else {
            String hLabel = heightLabel(lastVideoHeight);
            if (!hLabel.isEmpty() && !hLabel.equalsIgnoreCase("Auto")) {
                qualityBtn.setText("Auto (" + hLabel + ")");
            } else {
                qualityBtn.setText("Auto (720p)");
            }
        }
    }

    private Format currentSelectedFormat() {
        if (player == null) return null;
        Tracks tracks = player.getCurrentTracks();
        for (Tracks.Group group : tracks.getGroups()) {
            if (group.getType() != C.TRACK_TYPE_VIDEO) continue;
            TrackSelectionOverride override =
                    player.getTrackSelectionParameters().overrides.get(group.getMediaTrackGroup());
            if (override != null && !override.trackIndices.isEmpty()) {
                int idx = override.trackIndices.get(0).intValue();
                if (idx >= 0 && idx < group.length) {
                    return group.getTrackFormat(idx);
                }
            }
        }
        return null;
    }

    private static String getResolutionName(Format f) {
        if (f == null) return "Auto";
        int w = f.width;
        int h = f.height;
        if (w >= 3000 || h >= 1500) return "4K Ultra HD (CPU Heavy)";
        if (w >= 2200 || h >= 1200) return "1440p QHD";
        if (w >= 1600 || h >= 800)  return "1080p Full HD (Hardware 60FPS)";
        if (w >= 1000 || h >= 500)  return "720p HD (Optimal)";
        if (w >= 700  || h >= 350)  return "480p SD";
        if (w >= 500  || h >= 250)  return "360p Data Saver";
        if (h > 0) return h + "p";
        return "Standard HD";
    }

    private static String formatLabel(Format f) {
        if (f == null) return "Auto";
        int w = f.width;
        int h = f.height;
        if (w >= 3000 || h >= 1500) return "4K";
        if (w >= 2200 || h >= 1200) return "1440p";
        if (w >= 1600 || h >= 800)  return "1080p";
        if (w >= 1000 || h >= 500)  return "720p";
        if (w >= 700  || h >= 350)  return "480p";
        if (w >= 500  || h >= 250)  return "360p";
        if (h > 0) return h + "p";
        return "1080p";
    }

    private static String heightLabel(int h) {
        if (h >= 1500) return "4K";
        if (h >= 1200) return "1440p";
        if (h >= 800)  return "1080p";
        if (h >= 500)  return "720p";
        if (h >= 350)  return "480p";
        if (h >= 250)  return "360p";
        if (h > 0) return h + "p";
        return "1080p";
    }

    private static String fitLabel(int mode) {
        switch (mode) {
            case AspectRatioFrameLayout.RESIZE_MODE_FIT: return "Aspect: Fit";
            case AspectRatioFrameLayout.RESIZE_MODE_ZOOM: return "Aspect: Fill";
            case AspectRatioFrameLayout.RESIZE_MODE_FILL: return "Aspect: Stretch";
            default: return "Aspect: Fit";
        }
    }

    private static boolean canDecodeAvc(int width, int height) {
        if (width <= 0 || height <= 0) return true;
        // On 1080p mobile decoders (Snapdragon 6s Gen 3 / Adreno 619), check hardware limits
        if (height > 1080 || width > 1920) {
            try {
                MediaCodecList mcl = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
                for (MediaCodecInfo ci : mcl.getCodecInfos()) {
                    if (ci.isEncoder()) continue;
                    for (String type : ci.getSupportedTypes()) {
                        if (!"video/avc".equalsIgnoreCase(type)) continue;
                        try {
                            MediaCodecInfo.VideoCapabilities vc =
                                    ci.getCapabilitiesForType(type).getVideoCapabilities();
                            if (vc != null && vc.isSizeSupported(width, height)) {
                                return true;
                            }
                        } catch (Exception ignored) {}
                    }
                }
            } catch (Exception ignored) {}
            return false;
        }
        return true;
    }
    private int getMaxHardwareVideoWidth() {
        if (canDecodeAvc(3840, 2160)) return 3840;
        return 1920;
    }

    private int getMaxHardwareVideoHeight() {
        if (canDecodeAvc(3840, 2160)) return 2160;
        return 1080;
    }

    private String formatDuration(long ms) {
        if (ms <= 0) return "00:00";
        long totalSeconds = ms / 1000;
        long seconds = totalSeconds % 60;
        long minutes = (totalSeconds / 60) % 60;
        long hours = totalSeconds / 3600;

        if (hours > 0) {
            return String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds);
        } else {
            return String.format(Locale.US, "%02d:%02d", minutes, seconds);
        }
    }

    // --- DRAWABLES & STYLING HELPERS ---
    private int dp(int value) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        );
    }

    private TextView createGlassChip(String text, View.OnClickListener listener) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(dp(12), dp(8), dp(12), dp(8));
        tv.setGravity(Gravity.CENTER);
        tv.setBackground(glassChip());
        tv.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            listener.onClick(v);
        });
        return tv;
    }

    private LinearLayout.LayoutParams chipLp() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
        );
        lp.leftMargin = dp(8);
        return lp;
    }

    private TextView createCircleButton(String text, int sizeDp, int spSize, View.OnClickListener listener) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, spSize);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setGravity(Gravity.CENTER);
        tv.setBackground(glassCircle(dp(sizeDp)));
        tv.setOnClickListener(listener);
        return tv;
    }

    private RippleDrawable glassCircle(int sizePx) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(0x77111111);
        gd.setCornerRadius(sizePx / 2f);
        gd.setStroke(dp(1), 0x33FFFFFF);
        return new RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), gd, null);
    }

    private RippleDrawable accentCircle(int sizePx) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(COLOR_PRIMARY_RED);
        gd.setCornerRadius(sizePx / 2f);
        return new RippleDrawable(ColorStateList.valueOf(0x66FFFFFF), gd, null);
    }

    private RippleDrawable glassChip() {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(0x77181818);
        gd.setCornerRadius(dp(14));
        gd.setStroke(dp(1), 0x22FFFFFF);
        return new RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), gd, null);
    }

    private GradientDrawable glassPill() {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(0xCC000000);
        gd.setCornerRadius(dp(20));
        gd.setStroke(dp(1), 0x33FFFFFF);
        return gd;
    }
    // --- PICTURE-IN-PICTURE (PiP) MODE ---
    public void enterPipMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                if (hudOverlay != null) hudOverlay.setVisibility(View.GONE);
                if (nextEpisodeCountdownCard != null) nextEpisodeCountdownCard.setVisibility(View.GONE);
                if (postPlayOverlay != null) postPlayOverlay.setVisibility(View.GONE);

                PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder();
                builder.setAspectRatio(new Rational(16, 9));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    builder.setAutoEnterEnabled(true);
                    builder.setSeamlessResizeEnabled(true);
                }
                enterPictureInPictureMode(builder.build());
            } catch (Exception e) {
                Log.e(TAG, "Failed to enter Picture-in-Picture mode", e);
            }
        } else {
            Toast.makeText(this, "Picture-in-Picture requires Android 8.0+", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (player != null && player.isPlaying()) {
            enterPipMode();
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        if (isInPictureInPictureMode) {
            if (hudOverlay != null) hudOverlay.setVisibility(View.GONE);
            if (nextEpisodeCountdownCard != null) nextEpisodeCountdownCard.setVisibility(View.GONE);
            if (postPlayOverlay != null) postPlayOverlay.setVisibility(View.GONE);
        } else {
            if (hudOverlay != null) hudOverlay.setVisibility(View.VISIBLE);
        }
    }

    // --- NEXT EPISODE PERSISTENT FLOATING CARD (APPLE OBSIDIAN SPEC) ---
    private void buildNextEpisodeCountdownCard(FrameLayout root) {
        if (isMovie || nextEpisodeObj == null) return;

        nextEpisodeCountdownCard = new FrameLayout(this);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(0xF2141418);
        cardBg.setCornerRadius(dp(16));
        cardBg.setStroke(dp(1), 0x22FFFFFF);
        nextEpisodeCountdownCard.setBackground(cardBg);
        nextEpisodeCountdownCard.setPadding(dp(16), dp(12), dp(16), dp(14));
        nextEpisodeCountdownCard.setVisibility(View.GONE);

        LinearLayout cardContent = new LinearLayout(this);
        cardContent.setOrientation(LinearLayout.VERTICAL);

        // Header Row: "UP NEXT" label + "✕" Close icon
        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView upNextLabel = new TextView(this);
        upNextLabel.setText("UP NEXT");
        upNextLabel.setTextColor(0x99FFFFFF);
        upNextLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        upNextLabel.setTypeface(Typeface.DEFAULT_BOLD);
        upNextLabel.setLetterSpacing(0.08f);
        headerRow.addView(upNextLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.0f));

        TextView dismissBtn = new TextView(this);
        dismissBtn.setText("✕");
        dismissBtn.setTextColor(0x77FFFFFF);
        dismissBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        dismissBtn.setGravity(Gravity.CENTER);
        dismissBtn.setBackground(glassCircle(dp(26)));
        dismissBtn.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            dismissNextEpisodeCard();
        });
        headerRow.addView(dismissBtn, new LinearLayout.LayoutParams(dp(26), dp(26)));
        cardContent.addView(headerRow);

        // Episode Title
        countdownTitleView = new TextView(this);
        int season = nextEpisodeObj.optInt("season", 1);
        int ep = nextEpisodeObj.optInt("episode", 1);
        String epTitle = nextEpisodeObj.optString("title", "Next Episode");
        countdownTitleView.setText("S" + season + ":E" + ep + " • " + epTitle);
        countdownTitleView.setTextColor(Color.WHITE);
        countdownTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        countdownTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        countdownTitleView.setMaxLines(1);
        countdownTitleView.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        titleLp.topMargin = dp(4);
        titleLp.bottomMargin = dp(10);
        cardContent.addView(countdownTitleView, titleLp);

        // Tactile Action Button: Play Next Episode
        TextView playNowBtn = new TextView(this);
        playNowBtn.setText("▶ Play Next Episode");
        playNowBtn.setTextColor(Color.BLACK);
        playNowBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        playNowBtn.setTypeface(Typeface.DEFAULT_BOLD);
        playNowBtn.setGravity(Gravity.CENTER);
        GradientDrawable playBg = new GradientDrawable();
        playBg.setColor(Color.WHITE);
        playBg.setCornerRadius(dp(10));
        playNowBtn.setBackground(new RippleDrawable(ColorStateList.valueOf(0x44000000), playBg, null));
        playNowBtn.setPadding(dp(12), dp(8), dp(12), dp(8));
        playNowBtn.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            triggerPlayNextEpisode();
        });
        cardContent.addView(playNowBtn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(38)));

        nextEpisodeCountdownCard.addView(cardContent, new FrameLayout.LayoutParams(
                dp(270), ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(
                dp(270), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END
        );
        cardLp.rightMargin = dp(24);
        cardLp.bottomMargin = dp(80);
        root.addView(nextEpisodeCountdownCard, cardLp);
    }

    private void showNextEpisodeCard() {
        if (isCountdownActive || userDismissedNextEp || nextEpisodeCountdownCard == null) return;
        isCountdownActive = true;
        nextEpisodeCountdownCard.setVisibility(View.VISIBLE);
        nextEpisodeCountdownCard.setAlpha(0f);
        nextEpisodeCountdownCard.animate().alpha(1f).setDuration(200).start();
    }

    private void dismissNextEpisodeCard() {
        userDismissedNextEp = true;
        isCountdownActive = false;
        if (nextEpisodeCountdownCard != null) {
            nextEpisodeCountdownCard.animate().alpha(0f).setDuration(200).withEndAction(() -> nextEpisodeCountdownCard.setVisibility(View.GONE)).start();
        }
    }

    private void triggerPlayNextEpisode() {
        if (nextEpisodeObj == null) {
            reportPlaybackResult("closed", "Video ended");
            finish();
            return;
        }
        int season = nextEpisodeObj.optInt("season", 1);
        int ep = nextEpisodeObj.optInt("episode", 1);
        dismissNextEpisodeCard();
        showNetworkPill("⚡ Resolving Episode " + ep + "...", COLOR_PRIMARY_RED, false);
        ExoPlayerPlugin.sendNextEpisodeEvent(season, ep);
    }

    // --- POST-PLAY FLOATING SLIDER (ATOMIC DESIGN SPEC: REAL TMDB POSTERS, NO TEXT SLOP) ---
    private void buildPostPlayOverlay(FrameLayout root) {
        postPlayOverlay = new FrameLayout(this);
        postPlayOverlay.setBackgroundColor(Color.TRANSPARENT);
        postPlayOverlay.setVisibility(View.GONE);

        // Compact Obsidian Squircle Floating Card
        FrameLayout cardContainer = new FrameLayout(this);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(0xF6141418);
        cardBg.setCornerRadius(dp(20));
        cardBg.setStroke(dp(1), 0x26FFFFFF);
        cardContainer.setBackground(cardBg);
        cardContainer.setPadding(dp(18), dp(14), dp(18), dp(16));

        LinearLayout cardContent = new LinearLayout(this);
        cardContent.setOrientation(LinearLayout.VERTICAL);
        cardContent.setGravity(Gravity.CENTER_HORIZONTAL);

        // 1. Symmetrical Top Header: [ ⟲ Replay ] • More Like This • [ ✕ Close ]
        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);
        headerRow.setPadding(dp(4), 0, dp(4), dp(12));

        // Left Replay Icon Button
        TextView replayBtn = new TextView(this);
        replayBtn.setText("⟲");
        replayBtn.setTextColor(Color.WHITE);
        replayBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        replayBtn.setGravity(Gravity.CENTER);
        replayBtn.setBackground(glassCircle(dp(36)));
        replayBtn.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            hidePostPlayOverlay();
            if (player != null) {
                player.seekTo(0);
                player.play();
            }
        });
        headerRow.addView(replayBtn, new LinearLayout.LayoutParams(dp(36), dp(36)));

        // Center Title
        TextView headerTitle = new TextView(this);
        headerTitle.setText("More Like This");
        headerTitle.setTextColor(Color.WHITE);
        headerTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        headerTitle.setTypeface(Typeface.DEFAULT_BOLD);
        headerTitle.setGravity(Gravity.CENTER);
        headerTitle.setLetterSpacing(0.05f);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.0f);
        headerRow.addView(headerTitle, titleLp);

        // Right Close Icon Button
        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(0x99FFFFFF);
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        closeBtn.setGravity(Gravity.CENTER);
        closeBtn.setBackground(glassCircle(dp(36)));
        closeBtn.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            reportPlaybackResult("closed", "User finished video");
            finish();
        });
        headerRow.addView(closeBtn, new LinearLayout.LayoutParams(dp(36), dp(36)));

        cardContent.addView(headerRow, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // 2. Horizontal Recommendation Slider with Real 2:3 Cinema Posters (Clean Visual Artwork)
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);

        LinearLayout sliderRow = new LinearLayout(this);
        sliderRow.setOrientation(LinearLayout.HORIZONTAL);
        sliderRow.setGravity(Gravity.CENTER_VERTICAL);
        sliderRow.setPadding(dp(2), 0, dp(2), 0);

        // If TV with next episode, add Up Next Card as the first card in the slider
        if (!isMovie && nextEpisodeObj != null) {
            FrameLayout upNextCard = new FrameLayout(this);
            GradientDrawable upNextBg = new GradientDrawable();
            upNextBg.setColor(0xEE1E1E28);
            upNextBg.setCornerRadius(dp(16));
            upNextBg.setStroke(dp(1), 0x44FFFFFF);
            upNextCard.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), upNextBg, null));
            upNextCard.setPadding(dp(14), dp(12), dp(14), dp(12));

            LinearLayout upNextContent = new LinearLayout(this);
            upNextContent.setOrientation(LinearLayout.VERTICAL);
            upNextContent.setGravity(Gravity.CENTER_HORIZONTAL);

            TextView upNextBadge = new TextView(this);
            upNextBadge.setText("UP NEXT");
            upNextBadge.setTextColor(COLOR_PRIMARY_RED);
            upNextBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f);
            upNextBadge.setTypeface(Typeface.DEFAULT_BOLD);
            upNextBadge.setLetterSpacing(0.06f);
            upNextContent.addView(upNextBadge);

            int season = nextEpisodeObj.optInt("season", 1);
            int ep = nextEpisodeObj.optInt("episode", 1);
            String epTitle = nextEpisodeObj.optString("title", "Next Episode");

            TextView epTitleTv = new TextView(this);
            epTitleTv.setText("S" + season + ":E" + ep + "\n" + epTitle);
            epTitleTv.setTextColor(Color.WHITE);
            epTitleTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            epTitleTv.setTypeface(Typeface.DEFAULT_BOLD);
            epTitleTv.setMaxLines(2);
            epTitleTv.setEllipsize(TextUtils.TruncateAt.END);
            epTitleTv.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams epLp = new LinearLayout.LayoutParams(dp(94), ViewGroup.LayoutParams.WRAP_CONTENT);
            epLp.topMargin = dp(6);
            epLp.bottomMargin = dp(10);
            upNextContent.addView(epTitleTv, epLp);

            TextView playEpBtn = new TextView(this);
            playEpBtn.setText("▶ Play");
            playEpBtn.setTextColor(Color.BLACK);
            playEpBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
            playEpBtn.setTypeface(Typeface.DEFAULT_BOLD);
            playEpBtn.setGravity(Gravity.CENTER);
            GradientDrawable pBg = new GradientDrawable();
            pBg.setColor(Color.WHITE);
            pBg.setCornerRadius(dp(10));
            playEpBtn.setBackground(pBg);
            playEpBtn.setPadding(dp(14), dp(6), dp(14), dp(6));
            upNextContent.addView(playEpBtn, new LinearLayout.LayoutParams(dp(86), dp(32)));

            upNextCard.addView(upNextContent, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER
            ));

            upNextCard.setOnClickListener(v -> {
                v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                triggerPlayNextEpisode();
            });

            LinearLayout.LayoutParams unLp = new LinearLayout.LayoutParams(dp(112), dp(168));
            unLp.rightMargin = dp(12);
            sliderRow.addView(upNextCard, unLp);
        }

        // Add Pure Visual 2:3 TMDB Poster Cards (No Text Titles)
        if (recommendationsArr != null && recommendationsArr.length() > 0) {
            for (int i = 0; i < Math.min(recommendationsArr.length(), 10); i++) {
                JSONObject rObj = recommendationsArr.optJSONObject(i);
                if (rObj == null) continue;

                final int recId = rObj.optInt("id");
                final String recType = rObj.optString("type", "movie");
                final String posterPath = rObj.optString("posterPath", rObj.optString("poster_path", ""));
                final double rating = rObj.optDouble("voteAverage", rObj.optDouble("vote_average", 0.0));

                FrameLayout card = new FrameLayout(this);
                GradientDrawable cBg = new GradientDrawable();
                cBg.setColor(0xFF141418);
                cBg.setCornerRadius(dp(16));
                cBg.setStroke(dp(1), 0x22FFFFFF);
                card.setBackground(cBg);
                card.setClipToOutline(true);

                // 1. Poster ImageView
                ImageView posterIv = new ImageView(this);
                posterIv.setScaleType(ImageView.ScaleType.CENTER_CROP);
                card.addView(posterIv, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT
                ));
                if (!posterPath.isEmpty()) {
                    loadPosterAsync(posterPath, posterIv);
                }

                // 2. Gold Rating Chip (Top Right)
                if (rating > 0) {
                    TextView rScore = new TextView(this);
                    rScore.setText("★ " + String.format(Locale.US, "%.1f", rating));
                    rScore.setTextColor(0xFFFFC107);
                    rScore.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f);
                    rScore.setTypeface(Typeface.DEFAULT_BOLD);
                    GradientDrawable rBg = new GradientDrawable();
                    rBg.setColor(0xDD000000);
                    rBg.setCornerRadius(dp(7));
                    rScore.setBackground(rBg);
                    rScore.setPadding(dp(6), dp(3), dp(6), dp(3));
                    FrameLayout.LayoutParams scoreLp = new FrameLayout.LayoutParams(
                            FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END
                    );
                    scoreLp.topMargin = dp(7);
                    scoreLp.rightMargin = dp(7);
                    card.addView(rScore, scoreLp);
                }

                // 3. Tactile Ripple Feedback Layer
                View rippleView = new View(this);
                GradientDrawable mask = new GradientDrawable();
                mask.setCornerRadius(dp(16));
                mask.setColor(Color.WHITE);
                rippleView.setBackground(new RippleDrawable(ColorStateList.valueOf(0x44FFFFFF), null, mask));
                card.addView(rippleView, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT
                ));

                card.setOnClickListener(v -> {
                    v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                    ExoPlayerPlugin.sendOpenMediaEvent(recId, recType);
                    finish();
                });

                LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(dp(112), dp(168));
                cardLp.rightMargin = dp(12);
                sliderRow.addView(card, cardLp);
            }
        }

        scroll.addView(sliderRow, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        cardContent.addView(scroll, new LinearLayout.LayoutParams(
                dp(580), ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        cardContainer.addView(cardContent, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        FrameLayout.LayoutParams cbLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER
        );
        postPlayOverlay.addView(cardContainer, cbLp);
        root.addView(postPlayOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT
        ));
    }

    private void loadPosterAsync(String posterPath, ImageView imageView) {
        if (posterPath == null || posterPath.isEmpty()) return;
        String clean = posterPath.startsWith("/") ? posterPath : "/" + posterPath;
        String urlStr = posterPath.startsWith("http") ? posterPath : "https://image.tmdb.org/t/p/w342" + clean;

        new Thread(() -> {
            try {
                URL url = new URL(urlStr);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setDoInput(true);
                conn.connect();
                Bitmap bitmap = BitmapFactory.decodeStream(conn.getInputStream());
                if (bitmap != null) {
                    mainHandler.post(() -> {
                        imageView.setImageBitmap(bitmap);
                        imageView.setAlpha(0f);
                        imageView.animate().alpha(1f).setDuration(250).start();
                    });
                }
            } catch (Exception ignored) {}
        }).start();
    }

    private void showPostPlayOverlay() {
        if (postPlayOverlay == null) return;
        dismissNextEpisodeCard();
        mainHandler.removeCallbacks(hideHudRunnable);

        // Keep top header visible persistently as stream has ended
        if (topHeader != null) {
            topHeader.setVisibility(View.VISIBLE);
            topHeader.setAlpha(1f);
        }
        if (centerControls != null) centerControls.setVisibility(View.GONE);
        if (bottomBar != null) bottomBar.setVisibility(View.GONE);
        if (hudOverlay != null) {
            hudOverlay.setVisibility(View.VISIBLE);
            hudOverlay.setAlpha(1f);
        }

        postPlayOverlay.setVisibility(View.VISIBLE);
        postPlayOverlay.setAlpha(0f);
        postPlayOverlay.animate().alpha(1f).setDuration(250).start();
    }

    private void hidePostPlayOverlay() {
        if (postPlayOverlay == null) return;
        postPlayOverlay.animate().alpha(0f).setDuration(200).withEndAction(() -> postPlayOverlay.setVisibility(View.GONE)).start();
        if (centerControls != null) centerControls.setVisibility(View.VISIBLE);
        if (bottomBar != null) bottomBar.setVisibility(View.VISIBLE);
        if (hudOverlay != null) hudOverlay.setVisibility(View.VISIBLE);
    }
    public void playNewStream(String url, String title, String nextEpisodeJson, String subtitlesJson, String serversJson) {
        mainHandler.post(() -> {
            try {
                if (player == null || currentDataSourceFactory == null) return;
                currentUrl = url;
                if (title != null && !title.isEmpty() && titleView != null) {
                    titleView.setText(title);
                }

                userDismissedNextEp = false;
                isCountdownActive = false;
                if (nextEpisodeCountdownCard != null) {
                    nextEpisodeCountdownCard.setVisibility(View.GONE);
                }
                hidePostPlayOverlay();

                if (nextEpisodeJson != null && !nextEpisodeJson.isEmpty()) {
                    try {
                        nextEpisodeObj = new JSONObject(nextEpisodeJson);
                    } catch (Exception ignored) {}
                } else {
                    nextEpisodeObj = null;
                }

                if (subtitlesJson != null && !subtitlesJson.isEmpty()) {
                    subtitleOptions.clear();
                    try {
                        JSONArray arr = new JSONArray(subtitlesJson);
                        for (int i = 0; i < arr.length(); i++) {
                            JSONObject s = arr.getJSONObject(i);
                            SubtitleTrackOption opt = new SubtitleTrackOption();
                            opt.url = s.optString("url");
                            opt.label = s.optString("label", "English");
                            opt.lang = s.optString("lang", "en");
                            if (opt.url != null && !opt.url.isEmpty()) {
                                subtitleOptions.add(opt);
                            }
                        }
                    } catch (Exception ignored) {}
                }

                showNetworkPill("⚡ Connected • Streaming 4K", 0xFF141418, true);

                MediaItem mediaItem = new MediaItem.Builder().setUri(url).build();
                HlsMediaSource.Factory hlsFactory = new HlsMediaSource.Factory(currentDataSourceFactory);
                player.setMediaSource(hlsFactory.createMediaSource(mediaItem));
                player.prepare();
                player.seekTo(0);
                player.play();
            } catch (Exception e) {
                Log.e(TAG, "Failed to switch stream in-place", e);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        sCurrentActivity = this;
        hideSystemBars();
        if (player != null && !player.isPlaying()) {
            player.play();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) player.pause();
    }

    @Override
    protected void onDestroy() {
        reportPlaybackResult("closed", "");
        super.onDestroy();
        if (noisyReceiver != null) {
            try { unregisterReceiver(noisyReceiver); } catch (Exception ignored) {}
            noisyReceiver = null;
        }
        if (sCurrentActivity == this) {
            sCurrentActivity = null;
        }
        mainHandler.removeCallbacksAndMessages(null);
        if (connectivityManager != null && networkCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (Exception ignored) {}
        }
        if (player != null) {
            player.release();
            player = null;
        }
    }

    @Override
    public void onBackPressed() {
        reportPlaybackResult("closed", "User pressed back");
        super.onBackPressed();
    }
}
