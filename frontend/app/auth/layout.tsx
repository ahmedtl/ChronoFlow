import React from "react"
import { Timer, SquareKanban, Users } from "lucide-react"
import Logo from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"

const testimonial = {
  quote: "ChronoFlow gives me a simple way to track my time, manage projects, and stay productive across all my freelance work.",
  author: "Michael Brown",
  role: "Freelance Developer"
}

const stats = [
  { value: "10+", label: "Projects managed" },
  { value: "100+", label: "Tasks tracked" },
  { value: "24/7", label: "Time visibility" },
]

const features = [
  { icon: Timer, label: "Time tracking" },
  { icon: SquareKanban, label: "Project management" },
  { icon: Users, label: "Team collaboration" },
]

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex relative">
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-card via-background to-card relative overflow-hidden">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 -left-20 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl animate-gradient" />
          <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-gradient" style={{ animationDelay: "-7s" }} />
        </div>
        
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <Logo />
          
          <div className="space-y-8">
            <blockquote className="space-y-4">
              <p className="text-2xl font-medium leading-relaxed text-foreground text-balance">
                &ldquo;{testimonial.quote}&rdquo;
              </p>
              <footer className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-medium">
                  {testimonial.author.split(" ").map(n => n[0]).join("")}
                </div>
                <div>
                  <p className="font-medium text-foreground">{testimonial.author}</p>
                  <p className="text-sm text-muted-foreground">{testimonial.role}</p>
                </div>
              </footer>
            </blockquote>
            
            <div className="flex gap-8 pt-8 border-t border-border">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
          
          <div className="flex gap-6">
            {features.map((feature) => (
              <div key={feature.label} className="flex items-center gap-2 text-muted-foreground">
                <feature.icon className="w-4 h-4" />
                <span className="text-sm">{feature.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 flex flex-col">
        <div className="lg:hidden p-6 pb-0">
          <Logo />
        </div>
        
        <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
          <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-500">
            {children}
          </div>
        </div>
      </main>
    </div>
  )
}
