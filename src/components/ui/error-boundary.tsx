"use client"

import React, { Component, ErrorInfo, ReactNode } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { Button } from "@/components/atoms/button"
import { SquircleCard } from "@/components/atoms/squircle-card"

interface Props {
  children: ReactNode
  fallbackTitle?: string
  fallbackMessage?: string
  onReset?: () => void
}

interface State {
  hasError: boolean
  error: Error | null
}

export class PlayerErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("🚨 [PlayerErrorBoundary caught exception]:", error, errorInfo)
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null })
    if (this.props.onReset) {
      this.props.onReset()
    }
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-[300px] flex items-center justify-center p-4">
          <SquircleCard
            variant="elevated"
            radius="xl"
            className="w-full max-w-sm p-6 flex flex-col items-center justify-center text-center bg-[#141418]/95 border-white/[0.12] shadow-2xl"
          >
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-3 text-red-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">
              {this.props.fallbackTitle || "Playback Unavailable"}
            </h3>
            <p className="text-xs text-white/50 max-w-xs mb-5 leading-relaxed">
              {this.props.fallbackMessage || "An unexpected error occurred. Please try again."}
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={this.handleRetry}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              className="font-bold"
            >
              Try Again
            </Button>
          </SquircleCard>
        </div>
      )
    }

    return this.props.children
  }
}
