export interface EditorLayer {
  id: string;
  name: string;
  type: "image" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  isLocked?: boolean;
  isHidden?: boolean;

  // Image properties
  src?: string;
  originalSrc?: string;
  isBackground?: boolean;
  flipX?: boolean;
  flipY?: boolean;

  // Text properties
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fill?: string;
  align?: "left" | "center" | "right";
  fontWeight?: "normal" | "bold" | "600" | "700" | "800";
  fontStyle?: "normal" | "italic";
  textDecoration?: string;
  lineHeight?: number;
  letterSpacing?: number;
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  backgroundColor?: string;
  padding?: number;
  borderRadius?: number;
}

export interface SnapLine {
  orientation: "horizontal" | "vertical";
  position: number;
}

export interface BrandProfileContext {
  id?: string;
  name?: string;
  colors?: string[];
  fonts?: string[] | { heading: string; body: string };
  logoPath?: string;
}

export interface AssetVersionInfo {
  id: string;
  slot: number;
  version: number;
  imagePath: string;
  prompt?: string;
  isSelected: boolean;
  createdAt?: string;
  parentAssetId?: string;
}
