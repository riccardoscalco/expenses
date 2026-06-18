import type { SVGProps } from "react";

type PixelIconProps = SVGProps<SVGSVGElement>;

function PixelIcon({ children, ...props }: PixelIconProps) {
  const isDecorative = !props["aria-label"] && !props["aria-labelledby"];

  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden={isDecorative ? true : undefined}
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function PixelArchive(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="2" y="3" width="12" height="3" />
      <rect x="3" y="7" width="10" height="7" />
      <rect x="6" y="8" width="4" height="2" fill="hsl(var(--background))" />
    </PixelIcon>
  );
}

export function PixelArrowLeft(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="6" y="3" width="2" height="2" />
      <rect x="4" y="5" width="2" height="2" />
      <rect x="2" y="7" width="10" height="2" />
      <rect x="4" y="9" width="2" height="2" />
      <rect x="6" y="11" width="2" height="2" />
    </PixelIcon>
  );
}

export function PixelCheck(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="3" y="8" width="2" height="2" />
      <rect x="5" y="10" width="2" height="2" />
      <rect x="7" y="8" width="2" height="2" />
      <rect x="9" y="6" width="2" height="2" />
      <rect x="11" y="4" width="2" height="2" />
    </PixelIcon>
  );
}

export function PixelChevronDown(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="3" y="5" width="2" height="2" />
      <rect x="5" y="7" width="2" height="2" />
      <rect x="7" y="9" width="2" height="2" />
      <rect x="9" y="7" width="2" height="2" />
      <rect x="11" y="5" width="2" height="2" />
    </PixelIcon>
  );
}

export function PixelChevronLeft(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="8" y="3" width="2" height="2" />
      <rect x="6" y="5" width="2" height="2" />
      <rect x="4" y="7" width="2" height="2" />
      <rect x="6" y="9" width="2" height="2" />
      <rect x="8" y="11" width="2" height="2" />
    </PixelIcon>
  );
}

export function PixelChevronRight(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="6" y="3" width="2" height="2" />
      <rect x="8" y="5" width="2" height="2" />
      <rect x="10" y="7" width="2" height="2" />
      <rect x="8" y="9" width="2" height="2" />
      <rect x="6" y="11" width="2" height="2" />
    </PixelIcon>
  );
}

export function PixelFolderCog(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="2" y="4" width="5" height="2" />
      <rect x="2" y="6" width="12" height="8" />
      <rect x="8" y="8" width="2" height="2" fill="hsl(var(--background))" />
      <rect x="11" y="8" width="1" height="1" fill="hsl(var(--background))" />
      <rect x="7" y="11" width="1" height="1" fill="hsl(var(--background))" />
      <rect x="11" y="11" width="1" height="1" fill="hsl(var(--background))" />
    </PixelIcon>
  );
}

export function PixelLoader(props: PixelIconProps) {
  return (
    <PixelIcon role="status" {...props}>
      <rect x="7" y="1" width="2" height="4" />
      <rect x="7" y="11" width="2" height="4" opacity="0.35" />
      <rect x="11" y="7" width="4" height="2" opacity="0.75" />
      <rect x="1" y="7" width="4" height="2" opacity="0.55" />
    </PixelIcon>
  );
}

export function PixelPencil(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="3" y="11" width="2" height="2" />
      <rect x="5" y="9" width="2" height="2" />
      <rect x="7" y="7" width="2" height="2" />
      <rect x="9" y="5" width="2" height="2" />
      <rect x="11" y="3" width="2" height="2" />
      <rect x="2" y="13" width="3" height="1" />
    </PixelIcon>
  );
}

export function PixelPlus(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="7" y="3" width="2" height="10" />
      <rect x="3" y="7" width="10" height="2" />
    </PixelIcon>
  );
}

export function PixelRotateCcw(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="4" y="3" width="2" height="2" />
      <rect x="2" y="5" width="6" height="2" />
      <rect x="2" y="7" width="2" height="3" />
      <rect x="4" y="10" width="2" height="2" />
      <rect x="6" y="12" width="5" height="2" />
      <rect x="11" y="10" width="2" height="2" />
      <rect x="12" y="7" width="2" height="3" />
      <rect x="9" y="3" width="3" height="2" />
    </PixelIcon>
  );
}

export function PixelSave(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="3" y="2" width="10" height="12" />
      <rect x="5" y="3" width="5" height="4" fill="hsl(var(--background))" />
      <rect x="6" y="10" width="4" height="3" fill="hsl(var(--background))" />
      <rect x="11" y="3" width="1" height="3" fill="hsl(var(--background))" />
    </PixelIcon>
  );
}

export function PixelSettings(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="7" y="2" width="2" height="3" />
      <rect x="7" y="11" width="2" height="3" />
      <rect x="2" y="7" width="3" height="2" />
      <rect x="11" y="7" width="3" height="2" />
      <rect x="5" y="5" width="6" height="6" />
      <rect x="7" y="7" width="2" height="2" fill="hsl(var(--background))" />
    </PixelIcon>
  );
}

export function PixelTrash(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="5" y="2" width="6" height="2" />
      <rect x="3" y="4" width="10" height="2" />
      <rect x="4" y="7" width="8" height="7" />
      <rect x="6" y="8" width="1" height="4" fill="hsl(var(--background))" />
      <rect x="9" y="8" width="1" height="4" fill="hsl(var(--background))" />
    </PixelIcon>
  );
}

export function PixelX(props: PixelIconProps) {
  return (
    <PixelIcon {...props}>
      <rect x="3" y="3" width="2" height="2" />
      <rect x="5" y="5" width="2" height="2" />
      <rect x="7" y="7" width="2" height="2" />
      <rect x="9" y="5" width="2" height="2" />
      <rect x="11" y="3" width="2" height="2" />
      <rect x="5" y="9" width="2" height="2" />
      <rect x="3" y="11" width="2" height="2" />
      <rect x="9" y="9" width="2" height="2" />
      <rect x="11" y="11" width="2" height="2" />
    </PixelIcon>
  );
}
