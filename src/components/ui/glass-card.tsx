import { cn } from "@/lib/utils/cn";

type GlassCardProps = React.HTMLAttributes<HTMLDivElement> & {
  as?: "article" | "div" | "section";
  intensity?: "default" | "strong";
  material?: "elevated" | "glass" | "prominent" | "solid" | "subtle";
};

const materialClassName = {
  elevated: "material-elevated",
  glass: "material-glass-regular liquid-edge",
  prominent: "material-glass-prominent liquid-edge",
  solid: "material-solid",
  subtle: "material-glass-subtle liquid-edge"
};

export function GlassCard({
  as: Component = "div",
  className,
  intensity = "default",
  material,
  ...props
}: GlassCardProps) {
  const resolvedMaterial =
    material ?? (intensity === "strong" ? "prominent" : "glass");

  return (
    <Component
      className={cn(
        "rounded-glass p-5",
        materialClassName[resolvedMaterial],
        className
      )}
      {...props}
    />
  );
}

type GlassSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
  as?: "aside" | "div" | "header" | "nav" | "section";
  material?: GlassCardProps["material"];
};

export function GlassSurface({
  as: Component = "div",
  className,
  material = "glass",
  ...props
}: GlassSurfaceProps) {
  return (
    <Component
      className={cn(
        "rounded-glass",
        materialClassName[material ?? "glass"],
        className
      )}
      {...props}
    />
  );
}
