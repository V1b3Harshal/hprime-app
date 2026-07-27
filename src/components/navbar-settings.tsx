"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import { createPortal } from "react-dom"
import {
    Loader2, Camera, Check, X,
    User as UserIcon, Key, Bell, Globe, FileText, Shield,
    ChevronRight, LogOut, ChevronLeft, AtSign, KeyRound,
    ShieldCheck, Trash2, Upload, ChevronDown
} from "lucide-react"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"
import { trackEvent } from "@/lib/analytics"
import { useAuth } from "@/components/auth-provider"
import { usePanel } from "@/components/panel-provider"
import { useSettings } from "@/components/settings-provider"
import { useImageUpload } from "@/hooks/use-image-upload"
import { sileo } from "@/lib/custom-toast"
import { haptics } from "@/lib/haptics"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { getAvatarUrl } from "@/lib/image-utils"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"

const getInitials = (name: string) => {
    if (!name) return "";
    return name
        .split(/\s+/)
        .map((word) => word.slice(0, 1))
        .join('')
        .toUpperCase();
}

// Sleek, premium switch design matching watermelon color theme
function Switch({ checked, onChange, disabled }: { checked: boolean, onChange?: () => void, disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onChange}
            disabled={disabled}
            className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-red-650/20 focus:ring-offset-2 focus:ring-offset-black",
                checked ? "bg-red-650" : "bg-zinc-800",
                disabled && "opacity-50 pointer-events-none"
            )}
        >
            <span
                className={cn(
                    "pointer-events-none block h-5 w-5 rounded-full shadow-lg ring-0 transition duration-300 ease-in-out",
                    checked ? "translate-x-5 bg-white" : "translate-x-0 bg-zinc-400"
                )}
            />
        </button>
    )
}

// Custom Squircle Inputs & Selects
const SettingsInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input"> & { state?: "error" | "success" | "default" }>(
    ({ className, state = "default", id, name, ...props }, ref) => {
        const genId = React.useId()
        const fieldId = id || name || `settings-input-${genId.replace(/:/g, "")}`
        return (
            <input
                ref={ref}
                id={fieldId}
                name={name || fieldId}
                className={cn(
                    "w-full h-11 bg-zinc-900 px-4 text-white text-sm outline-none placeholder:text-white/20 transition-all rounded-xl border-none",
                    state === "error" && "focus:ring-4 focus:ring-red-500/10 border-red-500/50",
                    state === "success" && "focus:ring-4 focus:ring-emerald-500/10 border-emerald-500/50",
                    state === "default" && "focus:ring-4 focus:ring-white/5",
                    className
                )}
                {...props}
            />
        )
    }
)
SettingsInput.displayName = "SettingsInput"

const SettingsTextarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
    ({ className, id, name, ...props }, ref) => {
        const genId = React.useId()
        const fieldId = id || name || `settings-textarea-${genId.replace(/:/g, "")}`
        return (
            <textarea
                ref={ref}
                id={fieldId}
                name={name || fieldId}
                className={cn(
                    "w-full bg-zinc-900 p-4 text-white text-sm outline-none placeholder:text-white/20 transition-all focus:ring-4 focus:ring-white/5 rounded-xl border-none",
                    className
                )}
                {...props}
            />
        )
    }
)
SettingsTextarea.displayName = "SettingsTextarea"

const SettingsSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select"> & { icon?: React.ReactNode }>(
    ({ className, icon, children, id, name, ...props }, ref) => {
        const genId = React.useId()
        const fieldId = id || name || `settings-select-${genId.replace(/:/g, "")}`
        return (
            <div className="relative w-full">
                {icon && (
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/50">
                        {icon}
                    </span>
                )}
                <select
                    ref={ref}
                    id={fieldId}
                    name={name || fieldId}
                    className={cn(
                        "w-full h-11 bg-zinc-900 px-4 text-white text-sm outline-none appearance-none cursor-pointer transition-all focus:ring-4 focus:ring-white/5 rounded-xl border-none",
                        icon && "pl-11",
                        className
                    )}
                    {...props}
                >
                    {children}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 size-4 text-white/50" />
            </div>
        )
    }
)
SettingsSelect.displayName = "SettingsSelect"

// Section & Field Layout wrappers
function Section({ title, children }: { title: string, children: React.ReactNode }) {
    return (
        <section className="mt-10 first:mt-4">
            <h2 className="text-white font-extrabold text-base tracking-wide border-b border-white/5 pb-2.5">{title}</h2>
            <div className="mt-6 flex flex-col gap-6">{children}</div>
        </section>
    )
}

function Field({ label, htmlFor, hint, children }: { label: string, htmlFor: string, hint?: string, children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={htmlFor} className="text-white/60 text-xs font-bold uppercase tracking-widest pl-0.5">
                {label}
            </label>
            {children}
            {hint && <p className="text-white/40 text-[11px] font-medium pl-0.5 leading-normal">{hint}</p>}
        </div>
    )
}

// Stateful components with dynamic validation border feedback (Emerald / Red states)
interface StatefulInputProps extends Omit<React.ComponentProps<"input">, "value" | "onChange"> {
    value: string
    onChange: (val: string) => void
    validate: (val: string) => string | null
    onValidityChange?: (isValid: boolean) => void
    id?: string
    name?: string
}

function StatefulInput({
    value,
    onChange,
    validate,
    onValidityChange,
    className,
    placeholder,
    type = "text",
    id,
    name,
    ...props
}: StatefulInputProps) {
    const [focused, setFocused] = useState(false)
    const [touched, setTouched] = useState(false)
    const genId = React.useId()
    const fieldId = id || name || `stateful-input-${genId.replace(/:/g, "")}`

    const error = touched ? validate(value) : null
    const hasError = !!error
    const isSuccess = touched && !error && value.trim() !== ""

    const inputState = hasError ? "error" : isSuccess ? "success" : "default"

    useEffect(() => {
        onValidityChange?.(!validate(value))
    }, [value])

    return (
        <div className="w-full flex flex-col gap-1.5">
            <input
                id={fieldId}
                name={name || fieldId}
                value={value}
                onChange={(e) => {
                    setTouched(true)
                    onChange(e.target.value)
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                    setFocused(false)
                    setTouched(true)
                }}
                placeholder={placeholder}
                type={type}
                className={cn(
                    "w-full h-11 bg-zinc-900 px-4 text-white text-sm outline-none placeholder:text-white/20 transition-all rounded-xl border-none",
                    inputState === "error" && "focus:ring-4 focus:ring-red-500/10 border-red-500/50",
                    inputState === "success" && "focus:ring-4 focus:ring-emerald-500/10 border-emerald-500/50",
                    inputState === "default" && "focus:ring-4 focus:ring-white/5",
                    className
                )}
                {...props}
            />
            {error && (
                <p className="text-red-500 text-[11px] font-semibold pl-1 animate-pulse">
                    ⚠️ {error}
                </p>
            )}
        </div>
    )
}

interface StatefulTextareaProps extends Omit<React.ComponentProps<"textarea">, "value" | "onChange"> {
    value: string
    onChange: (val: string) => void
    validate: (val: string) => string | null
    onValidityChange?: (isValid: boolean) => void
}

function StatefulTextarea({
    value,
    onChange,
    validate,
    onValidityChange,
    className,
    placeholder,
    rows = 3,
    ...props
}: StatefulTextareaProps) {
    const [focused, setFocused] = useState(false)
    const [touched, setTouched] = useState(false)

    const error = touched ? validate(value) : null
    const hasError = !!error
    const isSuccess = touched && !error && value.trim() !== ""

    const inputState = hasError ? "error" : isSuccess ? "success" : "default"

    useEffect(() => {
        onValidityChange?.(!validate(value))
    }, [value])

    return (
        <div className="w-full flex flex-col gap-1.5">
            <textarea
                value={value}
                onChange={(e) => {
                    setTouched(true)
                    onChange(e.target.value)
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                    setFocused(false)
                    setTouched(true)
                }}
                placeholder={placeholder}
                rows={rows}
                className={cn(
                    "w-full bg-zinc-900 p-4 text-white text-sm outline-none placeholder:text-white/20 transition-all focus:border-white/20 focus:ring-4 focus:ring-white/5 rounded-none border border-white/10",
                    inputState === "error" && "focus:ring-4 focus:ring-red-500/10 border-red-500/50",
                    inputState === "success" && "focus:ring-4 focus:ring-emerald-500/10 border-emerald-500/50",
                    className
                )}
                {...props}
            />
            {error && (
                <p className="text-red-500 text-[11px] font-semibold pl-1 animate-pulse">
                    ⚠️ {error}
                </p>
            )}
        </div>
    )
}

interface StatefulUsernameProps {
    value: string
    onChange: (val: string) => void
    validate: (val: string) => string | null
    onValidityChange?: (isValid: boolean) => void
    disabled?: boolean
}

function StatefulUsernameInput({
    value,
    onChange,
    validate,
    onValidityChange,
    disabled
}: StatefulUsernameProps) {
    const [focused, setFocused] = useState(false)
    const [touched, setTouched] = useState(false)

    const error = touched ? validate(value) : null
    const hasError = !!error
    const isSuccess = touched && !error && value.trim() !== ""

    const inputState = hasError ? "error" : isSuccess ? "success" : "default"

    useEffect(() => {
        onValidityChange?.(!validate(value))
    }, [value])

    return (
        <div className="w-full flex flex-col gap-1.5">
            <div 
                className={cn(
                    "flex h-11 items-center gap-1.5 bg-zinc-900 px-4 transition-all rounded-none border border-white/10",
                    inputState === "error" && "focus-within:ring-4 focus-within:ring-red-500/10 border-red-500/50",
                    inputState === "success" && "focus-within:ring-4 focus-within:ring-emerald-500/10 border-emerald-500/50",
                    inputState === "default" && "focus-within:ring-4 focus-within:ring-white/5"
                )}
            >
                <AtSign className="size-3.5 text-white/40" />
                <input
                    id="settings-username-input"
                    name="settingsUsername"
                    value={value}
                    onChange={(e) => {
                        setTouched(true)
                        onChange(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())
                    }}
                    onFocus={() => setFocused(true)}
                    onBlur={() => {
                        setFocused(false)
                        setTouched(true)
                    }}
                    className="flex-1 bg-transparent text-white text-sm outline-none border-none pl-0.5"
                    placeholder="username"
                    disabled={disabled}
                    autoFocus
                />
            </div>
            {error && (
                <p className="text-red-500 text-[11px] font-semibold pl-1 animate-pulse">
                    ⚠️ {error}
                </p>
            )}
        </div>
    )
}

// Inline Field Component for direct inline saves/cancellations
interface InlineFieldProps {
    label: string
    value: string
    isEditing: boolean
    onEditToggle: () => void
    onSave: () => void
    onCancel: () => void
    isLoading?: boolean
    isSaveDisabled?: boolean
    placeholder?: string
    children: React.ReactNode
}

function InlineField({
    label,
    value,
    isEditing,
    onEditToggle,
    onSave,
    onCancel,
    isLoading = false,
    isSaveDisabled = false,
    placeholder,
    children
}: InlineFieldProps) {
    return (
        <div className="flex flex-col gap-2 border-b border-white/5 pb-5 last:border-none last:pb-0">
            <div className="flex items-center justify-between">
                <span className="text-white/60 text-xs font-bold uppercase tracking-widest pl-0.5">
                    {label}
                </span>
                {!isEditing ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onEditToggle}
                        className="text-[10px] h-7 px-3"
                    >
                        Edit
                    </Button>
                ) : (
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={onSave}
                            disabled={isLoading || isSaveDisabled}
                            className={cn(
                                "p-1.5 rounded-lg text-white transition-all cursor-pointer flex items-center justify-center border-none",
                                (isLoading || isSaveDisabled) ? "bg-zinc-850 opacity-40 cursor-not-allowed text-white/40" : "bg-green-600 hover:bg-green-700 active:scale-95"
                            )}
                            title="Save"
                        >
                            {isLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Check className="w-3.5 h-3.5" />
                            )}
                        </button>
                        <button
                            onClick={onCancel}
                            disabled={isLoading}
                            className="p-1.5 bg-zinc-800 rounded-lg text-white/70 hover:text-white active:scale-95 transition-all cursor-pointer flex items-center justify-center border-none"
                            title="Cancel"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>
            <div className="mt-1">
                {isEditing ? (
                    children
                ) : (
                    <div className="text-white text-sm pl-0.5 py-1 font-medium min-h-[36px] flex items-center">
                        {value || <span className="text-white/20 italic">{placeholder || "Not specified"}</span>}
                    </div>
                )}
            </div>
        </div>
    )
}

// Security Row Component using squircle logic
function SecurityRow({
    icon,
    title,
    description,
    cta,
    destructive,
    onClick,
}: {
    icon: React.ReactNode
    title: string
    description: string
    cta: string
    destructive?: boolean
    onClick?: () => void
}) {
    return (
        <div
            className={cn(
                "flex items-center justify-between gap-4 p-4 transition-all rounded-none border border-white/10",
                destructive ? "bg-red-500/[0.02] border-red-500/20" : "bg-zinc-900/20"
            )}
        >
            <div className="flex items-center gap-4 min-w-0">
                <div
                    className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/5 transition-all duration-300",
                        destructive ? "bg-red-500/10 text-red-500" : "bg-white/[0.06] text-white/80"
                    )}
                >
                    {icon}
                </div>
                <div className="min-w-0">
                    <div className="font-extrabold text-sm text-white leading-tight">{title}</div>
                    <p className="mt-1 text-white/40 text-xs font-semibold truncate leading-none">{description}</p>
                </div>
            </div>
            <Button
                variant={destructive ? "danger" : "outline"}
                size="sm"
                onClick={onClick}
                className={destructive ? "text-[10px]" : "text-[10px]"}
            >
                {cta}
            </Button>
        </div>
    )
}

function SettingsPanel({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
    const { user, signOut } = useAuth()
    const {
        preferences, setPreferences,
        displayName, setDisplayName,
        username, setUsername,
        avatar, setAvatar,
        isLoading,
        notifications, setNotifications,
        notificationSupported,
        isTogglingNotifications, setIsTogglingNotifications,
        contentRegion, setContentRegion,
        setIsTogglingRegion
    } = useSettings()

    // Inline field edit tracking state
    const [editingField, setEditingField] = useState<'name' | 'username' | 'pronouns' | 'bio' | 'password' | null>(null)

    // Inline field local states
    const [tempDisplayName, setTempDisplayName] = useState("")
    const [tempUsername, setTempUsername] = useState("")
    const [tempBio, setTempBio] = useState("")
    const [tempPronouns, setTempPronouns] = useState("")

    // Change password states
    const [newPassword, setNewPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")

    // Saving indicators
    const [isSavingName, setIsSavingName] = useState(false)
    const [isSavingUsername, setIsSavingUsername] = useState(false)
    const [isSavingPronouns, setIsSavingPronouns] = useState(false)
    const [isSavingBio, setIsSavingBio] = useState(false)
    const [isSavingPassword, setIsSavingPassword] = useState(false)

    // Validity states
    const [isNameValid, setIsNameValid] = useState(true)
    const [isUsernameValid, setIsUsernameValid] = useState(true)
    const [isPronounsValid, setIsPronounsValid] = useState(true)
    const [isBioValid, setIsBioValid] = useState(true)

    const isPasswordValid = useMemo(() => {
        return newPassword.length >= 6 && confirmPassword === newPassword
    }, [newPassword, confirmPassword])

    const imageUpload = useImageUpload({
        maxSizeMB: 5,
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.85
    })

    // Reset local fields when opening Settings
    useEffect(() => {
        if (isOpen) {
            setTempDisplayName(displayName || "")
            setTempUsername(username || "")
            setTempPronouns(preferences?.pronouns || "")
            setTempBio(preferences?.bio || "")
            setNewPassword("")
            setConfirmPassword("")
            setEditingField(null)
            imageUpload.reset()
        }
    }, [isOpen, displayName, username, preferences])

    // Validation rules
    const validateDisplayName = (val: string) => {
        if (!val.trim()) return "Display name is required"
        if (val.trim().length < 2) return "Must be at least 2 characters"
        if (val.trim().length > 50) return "Must be 50 characters or less"
        return null
    }

    const validateUsername = (val: string) => {
        if (!val.trim()) return "Handle is required"
        if (val.length < 3) return "Must be at least 3 characters"
        if (val.length > 20) return "Must be 20 characters or less"
        if (!/^[a-z0-9_]+$/.test(val)) return "Only lowercase letters, numbers, and underscores allowed"
        return null
    }

    const validatePronouns = (val: string) => {
        if (val && val.length > 30) return "Must be 30 characters or less"
        return null
    }

    const validateBio = (val: string) => {
        if (val && val.length > 240) return "Must be 240 characters or less"
        return null
    }

    const validatePassword = (pwd: string) => {
        if (!pwd) return "Password is required"
        if (pwd.length < 6) return "Must be at least 6 characters"
        return null
    }

    const validateConfirmPassword = (confirm: string) => {
        if (!confirm) return "Confirm password is required"
        if (confirm !== newPassword) return "Passwords do not match"
        return null
    }

    // Avatar handlers
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const fourteenDays = 14 * 24 * 60 * 60 * 1000
        const lastChange = user?.user_metadata?.last_avatar_change_at
        if (lastChange) {
            const timePassed = Date.now() - lastChange
            if (timePassed < fourteenDays) {
                const daysLeft = Math.ceil((fourteenDays - timePassed) / (24 * 60 * 60 * 1000))
                sileo.error({ title: "Cooldown Active", description: `You can change your avatar again in ${daysLeft} day${daysLeft > 1 ? 's' : ''}.` })
                return
            }
        }

        imageUpload.selectFile(file)
    }

    const handleAvatarUpload = async () => {
        if (!user) return

        try {
            const publicUrl = await imageUpload.upload(async (file) => {
                const fileExt = file.name.split('.').pop()
                const filePath = `${user.id}-${Math.random()}.${fileExt}`

                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(filePath, file)

                if (uploadError) throw uploadError

                const { data: { publicUrl } } = supabase.storage
                    .from('avatars')
                    .getPublicUrl(filePath)

                return publicUrl
            })

            if (publicUrl) {
                const updateRes = await api.put('/v1/user/profile', {
                    avatar: publicUrl
                })

                if (updateRes.data.success) {
                    setAvatar(publicUrl)
                    sileo.success({ title: "Success", description: "Avatar updated successfully!" })
                    imageUpload.reset()
                } else {
                    throw new Error("Failed to save avatar database record")
                }
            }
        } catch (err: any) {
            console.error(err)
            sileo.error({ title: "Upload Failed", description: err.message || "Failed to upload avatar" })
        }
    }

    // Direct Save Actions
    const handleSaveDisplayName = async () => {
        if (!isNameValid || !tempDisplayName.trim() || !user) return
        setIsSavingName(true)
        haptics.soft()
        try {
            const res = await api.put('/v1/user/profile', {
                displayName: tempDisplayName
            })
            if (res.data.success) {
                setDisplayName(tempDisplayName)
                sileo.success({ title: "Success", description: "Display name updated successfully!" })
                setEditingField(null)
            }
        } catch (e: any) {
            sileo.error({ title: "Error", description: e.response?.data?.message || "Failed to update display name" })
        } finally {
            setIsSavingName(false)
        }
    }

    const handleSaveUsername = async () => {
        if (!isUsernameValid || !tempUsername.trim() || !user) return
        setIsSavingUsername(true)
        haptics.soft()
        try {
            const res = await api.put('/v1/user/profile', {
                username: tempUsername
            })
            if (res.data.success) {
                setUsername(tempUsername)
                sileo.success({ title: "Success", description: "Username updated successfully!" })
                setEditingField(null)
            }
        } catch (e: any) {
            sileo.error({ title: "Error", description: e.response?.data?.message || "Failed to update username" })
        } finally {
            setIsSavingUsername(false)
        }
    }

    const handleSavePronouns = async () => {
        if (!isPronounsValid || !user) return
        setIsSavingPronouns(true)
        haptics.soft()
        try {
            const res = await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    pronouns: tempPronouns
                }
            })
            if (res.data.success) {
                setPreferences(prev => ({ ...prev, pronouns: tempPronouns }))
                sileo.success({ title: "Success", description: "Pronouns updated successfully!" })
                setEditingField(null)
            }
        } catch (e: any) {
            sileo.error({ title: "Error", description: e.response?.data?.message || "Failed to update pronouns" })
        } finally {
            setIsSavingPronouns(false)
        }
    }

    const handleSaveBio = async () => {
        if (!isBioValid || !user) return
        setIsSavingBio(true)
        haptics.soft()
        try {
            const res = await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    bio: tempBio
                }
            })
            if (res.data.success) {
                setPreferences(prev => ({ ...prev, bio: tempBio }))
                sileo.success({ title: "Success", description: "Bio updated successfully!" })
                setEditingField(null)
            }
        } catch (e: any) {
            sileo.error({ title: "Error", description: e.response?.data?.message || "Failed to update bio" })
        } finally {
            setIsSavingBio(false)
        }
    }

    const handleSavePassword = async () => {
        if (!isPasswordValid || !newPassword || !confirmPassword || !user) return
        setIsSavingPassword(true)
        haptics.soft()
        try {
            const res = await api.post('/v1/user/auth/change-password', {
                newPassword
            })
            if (res.data.success) {
                sileo.success({ title: "Success", description: "Password changed successfully!" })
                setNewPassword("")
                setConfirmPassword("")
                setEditingField(null)
            }
        } catch (e: any) {
            sileo.error({ title: "Error", description: e.response?.data?.message || "Failed to change password" })
        } finally {
            setIsSavingPassword(false)
        }
    }

    const handleTogglePushNotifications = async () => {
        if (!notificationSupported || isTogglingNotifications) return
        setIsTogglingNotifications(true)
        haptics.soft()
        try {
            if (Notification.permission !== 'granted') {
                const permission = await Notification.requestPermission()
                if (permission !== 'granted') {
                    sileo.error({ title: "Permission Denied", description: "Notification permission denied." })
                    return
                }
            }

            const newPref = !notifications
            await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    pushNotifications: newPref
                }
            })
            setNotifications(newPref)
            setPreferences(prev => ({ ...prev, pushNotifications: newPref }))
            sileo.success({ title: "Success", description: newPref ? "Notifications enabled" : "Notifications disabled" })
        } catch (e: any) {
            sileo.error({ title: "Error", description: "Failed to update notification settings" })
        } finally {
            setIsTogglingNotifications(false)
        }
    }

    const handleRegionChange = async (val: string) => {
        setIsTogglingRegion(true)
        haptics.soft()
        try {
            const newRegion = val as 'GLOBAL' | 'IN'
            document.cookie = `hprime_region_override=${newRegion}; path=/; max-age=31536000; SameSite=Lax`
            setContentRegion(newRegion)

            await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    contentRegion: newRegion
                }
            })
            setPreferences(prev => ({
                ...prev,
                contentRegion: newRegion
            }))
            sileo.success({ title: "Success", description: `Region switched to ${newRegion === 'IN' ? 'India' : 'Global'}` })
        } catch (e: any) {
            sileo.error({ title: "Error", description: "Failed to switch content region" })
        } finally {
            setIsTogglingRegion(false)
        }
    }

    const handleLanguageChange = async (val: string) => {
        haptics.soft()
        try {
            await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    language: val
                }
            })
            setPreferences(prev => ({ ...prev, language: val }))
            sileo.success({ title: "Success", description: `Language updated to ${val.toUpperCase()}` })
        } catch (e) {
            sileo.error({ title: "Error", description: "Failed to update language settings" })
        }
    }

    const handleTimezoneChange = async (val: string) => {
        haptics.soft()
        try {
            await api.put('/v1/user/profile', {
                preferences: {
                    ...preferences,
                    timezone: val
                }
            })
            setPreferences(prev => ({ ...prev, timezone: val }))
            sileo.success({ title: "Success", description: `Timezone updated to ${val.toUpperCase()}` })
        } catch (e) {
            sileo.error({ title: "Error", description: "Failed to update timezone settings" })
        }
    }

    const handleSignOut = async () => {
        onClose()
        await signOut()
    }

    const showPreview = imageUpload.preview || avatar
    const sessionEmail = user?.email || "Loading..."

    if (typeof document === 'undefined') return null

    const target = document.getElementById('hprime-drawer-content')
    if (!target) return null

    return createPortal(
        <div className={isOpen ? "contents" : "hidden"}>
            {/* Back Button */}
            <BackButton onClick={onClose} />

            {/* Scrollable Dashboard View */}
            <div className="flex-1 overflow-y-auto scrollbar-none bg-transparent text-white">
                <div className="mx-auto max-w-3xl px-6 sm:px-8 py-12 pb-32">
                    <div className="font-mono text-[10px] text-white/30 uppercase tracking-[0.3em] font-bold">
                        Account · Profile
                    </div>
                    <h1 className="mt-1.5 font-heading text-3xl font-black text-white leading-tight">Your Profile</h1>
                    <p className="mt-2 text-white/40 text-sm font-medium leading-relaxed">
                        Manage your display preferences, region configurations, and account security.
                    </p>

                    {isLoading ? (
                        <div className="space-y-8 mt-10">
                            <div className="h-20 bg-white/5 animate-pulse rounded-xl" />
                            <div className="h-40 bg-white/5 animate-pulse rounded-xl" />
                            <div className="h-32 bg-white/5 animate-pulse rounded-xl" />
                        </div>
                    ) : (
                        <>
                            {/* Photo Section */}
                            <Section title="Photo">
                                <div className="flex items-center gap-5">
                                    <Avatar 
                                        className={cn(
                                            "size-20 shrink-0 relative flex items-center justify-center bg-zinc-900",
                                            imageUpload.error && "animate-pulse"
                                        )}
                                    >
                                        <AvatarImage
                                            src={imageUpload.preview || getAvatarUrl(avatar) || ''}
                                            alt="Profile"
                                        />
                                        <AvatarFallback className="w-full h-full bg-gradient-to-br from-red-600/40 to-red-600/10 flex items-center justify-center text-white/30 font-bold">
                                            <UserIcon className="w-6 h-6" />
                                        </AvatarFallback>

                                        {imageUpload.isUploading && (
                                            <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-10">
                                                <Loader2 className="w-4 h-4 text-white animate-spin" />
                                            </div>
                                        )}
                                    </Avatar>
                                    <div className="flex flex-1 flex-col gap-2">
                                        <div className="flex items-center gap-2">
                                            {imageUpload.hasFile && imageUpload.preview ? (
                                                <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                                                    <button
                                                        onClick={handleAvatarUpload}
                                                        disabled={imageUpload.isUploading}
                                                        className="p-1.5 bg-green-600 hover:bg-green-700 active:scale-95 transition-all cursor-pointer flex items-center justify-center border-none rounded-lg text-white"
                                                        title="Upload Avatar"
                                                    >
                                                        <Check className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => imageUpload.reset()}
                                                        disabled={imageUpload.isUploading}
                                                        className="p-1.5 bg-zinc-800 rounded-lg text-white/70 hover:text-white active:scale-95 transition-all cursor-pointer flex items-center justify-center border-none"
                                                        title="Cancel"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <Button 
                                                    size="sm" 
                                                    variant="outline" 
                                                    type="button"
                                                    onClick={() => document.getElementById('navbar-avatar-input')?.click()}
                                                    disabled={imageUpload.isUploading}
                                                >
                                                    <Upload className="w-3.5 h-3.5" />
                                                    Upload
                                                </Button>
                                            )}
                                            
                                            {showPreview && !imageUpload.hasFile && (
                                                <Button 
                                                    size="sm" 
                                                    variant="ghost" 
                                                    type="button"
                                                    onClick={() => imageUpload.reset()}
                                                    disabled={imageUpload.isUploading}
                                                >
                                                    Remove
                                                </Button>
                                            )}
                                        </div>
                                        <p className="text-white/40 text-xs font-semibold">
                                            Recommended: 400×400 PNG, JPG, or SVG.
                                        </p>
                                    </div>
                                    <input
                                        type="file"
                                        id="navbar-avatar-input"
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleFileSelect}
                                    />
                                </div>
                            </Section>

                            {/* Identity Section */}
                            <Section title="Identity">
                                <InlineField
                                    label="Display name"
                                    value={displayName || ""}
                                    isEditing={editingField === 'name'}
                                    onEditToggle={() => {
                                        setTempDisplayName(displayName || "")
                                        setEditingField('name')
                                    }}
                                    onSave={handleSaveDisplayName}
                                    onCancel={() => {
                                        setTempDisplayName(displayName || "")
                                        setEditingField(null)
                                    }}
                                    isSaveDisabled={!isNameValid}
                                    isLoading={isSavingName}
                                    placeholder="Not specified"
                                >
                                    <StatefulInput
                                        value={tempDisplayName}
                                        onChange={setTempDisplayName}
                                        validate={validateDisplayName}
                                        onValidityChange={setIsNameValid}
                                        placeholder="Enter display name"
                                        disabled={isSavingName}
                                        autoFocus
                                    />
                                </InlineField>

                                <InlineField
                                    label="Handle"
                                    value={username ? `@${username}` : ""}
                                    isEditing={editingField === 'username'}
                                    onEditToggle={() => {
                                        setTempUsername(username || "")
                                        setEditingField('username')
                                    }}
                                    onSave={handleSaveUsername}
                                    onCancel={() => {
                                        setTempUsername(username || "")
                                        setEditingField(null)
                                    }}
                                    isSaveDisabled={!isUsernameValid}
                                    isLoading={isSavingUsername}
                                    placeholder="username"
                                >
                                    <StatefulUsernameInput
                                        value={tempUsername}
                                        onChange={setTempUsername}
                                        validate={validateUsername}
                                        onValidityChange={setIsUsernameValid}
                                        disabled={isSavingUsername}
                                    />
                                </InlineField>

                                <InlineField
                                    label="Pronouns"
                                    value={preferences?.pronouns || ""}
                                    isEditing={editingField === 'pronouns'}
                                    onEditToggle={() => {
                                        setTempPronouns(preferences?.pronouns || "")
                                        setEditingField('pronouns')
                                    }}
                                    onSave={handleSavePronouns}
                                    onCancel={() => {
                                        setTempPronouns(preferences?.pronouns || "")
                                        setEditingField(null)
                                    }}
                                    isSaveDisabled={!isPronounsValid}
                                    isLoading={isSavingPronouns}
                                    placeholder="e.g. they / them"
                                >
                                    <StatefulInput
                                        value={tempPronouns}
                                        onChange={setTempPronouns}
                                        validate={validatePronouns}
                                        onValidityChange={setIsPronounsValid}
                                        placeholder="e.g. they / them"
                                        disabled={isSavingPronouns}
                                        autoFocus
                                    />
                                </InlineField>

                                <InlineField
                                    label="Bio"
                                    value={preferences?.bio || ""}
                                    isEditing={editingField === 'bio'}
                                    onEditToggle={() => {
                                        setTempBio(preferences?.bio || "")
                                        setEditingField('bio')
                                    }}
                                    onSave={handleSaveBio}
                                    onCancel={() => {
                                        setTempBio(preferences?.bio || "")
                                        setEditingField(null)
                                    }}
                                    isSaveDisabled={!isBioValid}
                                    isLoading={isSavingBio}
                                    placeholder="Designer, engineer, generally indoors."
                                >
                                    <StatefulTextarea
                                        rows={3}
                                        value={tempBio}
                                        onChange={setTempBio}
                                        validate={validateBio}
                                        onValidityChange={setIsBioValid}
                                        placeholder="Designer, engineer, generally indoors."
                                        disabled={isSavingBio}
                                        autoFocus
                                    />
                                </InlineField>
                            </Section>

                            {/* Locale Section */}
                            <Section title="Locale">
                                <Field label="Email" htmlFor="p-email">
                                    <SettingsInput
                                        id="p-email"
                                        type="email"
                                        value={sessionEmail}
                                        readOnly
                                        disabled
                                        className="opacity-50 cursor-not-allowed border-dashed"
                                    />
                                </Field>
                                <Field label="Language" htmlFor="p-lang">
                                    <SettingsSelect
                                        id="p-lang"
                                        value={preferences?.language || "en"}
                                        onChange={(e) => handleLanguageChange(e.target.value)}
                                    >
                                        <option value="en" className="bg-[#141414]">English</option>
                                        <option value="es" className="bg-[#141414]">Español</option>
                                        <option value="fr" className="bg-[#141414]">Français</option>
                                        <option value="de" className="bg-[#141414]">Deutsch</option>
                                        <option value="ja" className="bg-[#141414]">日本語</option>
                                    </SettingsSelect>
                                </Field>
                                <Field label="Timezone" htmlFor="p-tz">
                                    <SettingsSelect
                                        id="p-tz"
                                        value={preferences?.timezone || "utc-5"}
                                        onChange={(e) => handleTimezoneChange(e.target.value)}
                                        icon={<Globe className="size-3.5 opacity-60" />}
                                    >
                                        <option value="utc-8" className="bg-[#141414]">Pacific (UTC−8)</option>
                                        <option value="utc-5" className="bg-[#141414]">Eastern (UTC−5)</option>
                                        <option value="utc" className="bg-[#141414]">UTC</option>
                                        <option value="utc+1" className="bg-[#141414]">Central European (UTC+1)</option>
                                        <option value="utc+9" className="bg-[#141414]">Japan (UTC+9)</option>
                                    </SettingsSelect>
                                </Field>
                                <Field label="Content Region" htmlFor="p-region">
                                    <SettingsSelect
                                        id="p-region"
                                        value={contentRegion}
                                        onChange={(e) => handleRegionChange(e.target.value)}
                                    >
                                        <option value="GLOBAL" className="bg-[#141414]">Global (All content catalog)</option>
                                        <option value="IN" className="bg-[#141414]">India (Region Only content)</option>
                                    </SettingsSelect>
                                </Field>
                            </Section>

                            {/* Preferences Section */}
                            <Section title="Preferences">
                                <div className="flex items-center justify-between bg-zinc-900/10 p-5 rounded-2xl border border-white/5">
                                    <div>
                                        <h4 className="text-white font-extrabold text-sm sm:text-base leading-snug">Push Notifications</h4>
                                        <p className="text-white/40 text-xs sm:text-sm font-medium mt-0.5">Customize real-time push alerts</p>
                                    </div>
                                    <Switch 
                                        checked={notifications} 
                                        onChange={handleTogglePushNotifications} 
                                        disabled={!notificationSupported}
                                    />
                                </div>
                            </Section>

                            {/* Security Section */}
                            <Section title="Security & Authentication">
                                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-500/[0.04] border border-emerald-500/20">
                                    <div className="flex items-center gap-4 min-w-0">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                            <ShieldCheck className="size-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-extrabold text-sm text-white leading-tight flex items-center gap-2">
                                                Verified Google 1-Click OAuth
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Active</span>
                                            </div>
                                            <p className="mt-1 text-white/50 text-xs font-medium truncate">
                                                Signed in securely with {sessionEmail}. No password required.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <SecurityRow
                                    destructive
                                    icon={<LogOut className="size-4" />}
                                    title="Sign out of HPrime"
                                    description="Disconnect your active session on this device."
                                    cta="Sign Out"
                                    onClick={handleSignOut}
                                />
                            </Section>
                        </>
                    )}
                </div>
            </div>
        </div>,
        target
    )
}

export function NavbarSettings() {
    const { activePanel, openPanel, closePanel } = usePanel()
    const isOpen = activePanel === 'settings'
    const { avatar, displayName } = useSettings()
    const triggerRef = useRef<HTMLButtonElement>(null)

    const handleToggle = () => {
        if (isOpen) {
            closePanel()
        } else {
            trackEvent('Opened Settings Menu')
            openPanel('settings')
        }
    }

    return (
        <>
            <button
                ref={triggerRef}
                onClick={handleToggle}
                className={cn(
                    "hp-trigger shrink-0 group relative cursor-pointer select-none outline-none",
                    "!bg-transparent !p-0 !h-auto !w-auto !border-none !rounded-full !transform-none"
                )}
                title="Account Settings"
            >
                <Avatar className={cn(
                    "w-7 h-7 md:w-9 md:h-9 transition-all duration-300 relative bg-zinc-900",
                    isOpen 
                    ? "scale-110" 
                    : "group-hover:scale-105 active:scale-95"
                )}>
                    <AvatarImage src={getAvatarUrl(avatar)} alt={displayName || "User"} />
                    <AvatarFallback className="text-[10px] md:text-xs">
                        {getInitials(displayName || "User")}
                    </AvatarFallback>
                </Avatar>
            </button>

            <SettingsPanel isOpen={isOpen} onClose={closePanel} />
        </>
    )
}
