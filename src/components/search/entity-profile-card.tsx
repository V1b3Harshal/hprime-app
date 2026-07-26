import { Sparkles } from "lucide-react"

export interface SearchEntity {
    id: number
    name: string
    profilePath: string | null
    knownFor: string
    biography: string
}

interface EntityProfileCardProps {
    entity: SearchEntity
}

export function EntityProfileCard({ entity }: EntityProfileCardProps) {
    return (
        <div className="relative group perspective-1000">
            <div className="flex flex-col md:flex-row gap-8 bg-[#0c0c0c] border border-white/10 rounded-[24px] p-8 md:p-10 backdrop-blur-3xl shadow-2xl overflow-hidden relative">
                {/* Avatar */}
                <div className="shrink-0 relative">
                    <div className="w-32 h-32 md:w-40 md:h-40 rounded-full border-2 border-white/10 overflow-hidden shadow-2xl relative z-10">
                        {entity.profilePath ? (
                            <img
                                src={`https://image.tmdb.org/t/p/w200${entity.profilePath}`}
                                alt={entity.name}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
                                <Sparkles className="w-8 h-8 text-white/20" />
                            </div>
                        )}
                    </div>
                    <div className="absolute inset-0 bg-red-600/20 blur-[50px] -z-10" />
                </div>

                {/* Info */}
                <div className="flex-1 space-y-6 relative z-10">
                    <div>
                        <h3 className="text-3xl md:text-5xl font-bold text-white tracking-tighter mb-2">{entity.name}</h3>
                        <div className="flex items-center gap-3">
                            <span className="px-3 py-1 bg-white/10 rounded-full text-xs font-bold uppercase tracking-widest text-white/60">
                                {entity.knownFor}
                            </span>
                        </div>
                    </div>

                    <p className="text-white/60 text-lg leading-relaxed line-clamp-3 md:line-clamp-4 group-hover:line-clamp-none transition-all duration-300">
                        {entity.biography}
                    </p>
                </div>
            </div>
        </div>
    )
}
