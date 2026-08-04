import { useState, useEffect } from "react"
import "./splash.css"

interface SplashProps {
    finish: () => void
}

export default function Splash({ finish }: SplashProps) {
    const [isExiting, setIsExiting] = useState(false)

    useEffect(() => {
        // Spinner screen stays visible while initial web app bundle finishes (1000ms)
        const exitTimer = setTimeout(() => {
            setIsExiting(true)
        }, 1000)

        // Complete finish callback after 250ms fade-out (1250ms total)
        const finishTimer = setTimeout(() => {
            finish()
        }, 1250)

        return () => {
            clearTimeout(exitTimer)
            clearTimeout(finishTimer)
        }
    }, [finish])

    return (
        <div className={`splash-screen ${isExiting ? "is-exiting" : ""}`}>
            {/* Authentic Netflix Red Morphing Arc SVG Spinner */}
            <svg className="netflix-spinner-svg" viewBox="0 0 50 50">
                <circle
                    className="netflix-spinner-bg"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="3.5"
                />
                <circle
                    className="netflix-spinner-path"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="3.5"
                />
            </svg>
        </div>
    )
}
