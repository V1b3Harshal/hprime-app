import { useEffect } from "react"
import "./splash.css"

interface SplashProps {
    finish: () => void
}

export default function Splash({ finish }: SplashProps) {
    useEffect(() => {
        const timer = setTimeout(() => {
            finish()
        }, 2000)
        return () => clearTimeout(timer)
    }, [finish])

    return (
        <div className="splash-screen">
            <img
                src="/logo3.svg"
                className="splash-logo"
                alt="HPrime"
            />
        </div>
    )
}
