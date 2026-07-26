import { ArrowRight } from "lucide-react"

import { MovieMetadata } from "@/types/movie"

interface AutocompleteDropdownProps {
    activeTab: 'search' | 'chat'
    showSuggestions: boolean
    suggestions: MovieMetadata[]
    onSelectSuggestion: (title: string, type: 'library') => void
}

export function AutocompleteDropdown({ activeTab, showSuggestions, suggestions, onSelectSuggestion }: AutocompleteDropdownProps) {
    return (
        <>
            {activeTab === 'search' && showSuggestions && suggestions.length > 0 && (
                <div
                    className="absolute top-full left-4 right-4 mt-6 bg-[#0c0c0c] border border-white/10 rounded-[20px] overflow-hidden shadow-[0_40px_80px_rgba(0,0,0,0.9)] backdrop-blur-3xl z-[70] p-3 animate-in fade-in slide-in-from-top-4 duration-200"
                >
                    {suggestions.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => onSelectSuggestion(item.title, 'library')}
                            className="flex items-center gap-5 p-5 hover:bg-white/5 cursor-pointer transition-all rounded-[14px] group/item"
                        >
                            <div className="w-12 h-16 relative flex-shrink-0 bg-white/5 rounded-lg overflow-hidden">
                                {item.posterPath && (
                                    <img
                                        src={`https://image.tmdb.org/t/p/w92${item.posterPath}`}
                                        alt={item.title}
                                        className="w-full h-full object-cover group-hover/item:scale-110 transition-transform duration-500"
                                    />
                                )}
                            </div>
                            <div className="flex-1">
                                <h4 className="font-semibold text-white text-lg tracking-tight leading-tight group-hover/item:text-red-500 transition-colors">{item.title}</h4>
                                <div className="flex items-center gap-3 mt-1.5 opacity-30">
                                    <span className="text-xs font-medium uppercase tracking-widest">{item.type}</span>
                                    <div className="w-1 h-1 rounded-full bg-white/40" />
                                    <span className="text-xs font-medium tracking-widest">{item.releaseDate.split('-')[0]}</span>
                                </div>
                            </div>
                            <ArrowRight className="w-5 h-5 text-white/10 group-hover/item:text-red-600 translate-x-0 group-hover/item:translate-x-2 transition-all mr-4" />
                        </div>
                    ))}
                </div>
            )}
        </>
    )
}
