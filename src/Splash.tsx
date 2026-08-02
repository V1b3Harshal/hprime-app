import { useEffect } from "react"
import "./splash.css"

interface SplashProps {
    finish: () => void
}

export default function Splash({ finish }: SplashProps) {
    useEffect(() => {
        const timer = setTimeout(() => {
            finish()
        }, 3100)
        return () => clearTimeout(timer)
    }, [finish])

    return (
        <div className="splash-screen">
            <div className="hprime-logo-wrap">
                <img
                    src="/icon.svg"
                    className="hprime-logo"
                    alt="HPRIME"
                />
            </div>
        </div>
    )
}
