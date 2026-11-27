"use client";

import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from "react";
import dynamic from "next/dynamic";
import { EditorLayer, SnapLine } from "./types";

// Dynamic import of Konva elements to ensure client-side rendering
const Stage = dynamic(() => import("react-konva").then((m) => m.Stage), { ssr: false });
const Layer = dynamic(() => import("react-konva").then((m) => m.Layer), { ssr: false });
const KonvaImage = dynamic(() => import("react-konva").then((m) => m.Image), { ssr: false });
const KonvaText = dynamic(() => import("react-konva").then((m) => m.Text), { ssr: false });
const KonvaRect = dynamic(() => import("react-konva").then((m) => m.Rect), { ssr: false });
const KonvaLine = dynamic(() => import("react-konva").then((m) => m.Line), { ssr: false });
const Transformer = dynamic(() => import("react-konva").then((m) => m.Transformer), { ssr: false });

export interface EditorCanvasRef {
  getStageDataUrl: (pixelRatio?: number) => string | null;
  getStage: () => any;
}

interface EditorCanvasProps {
  layers: EditorLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, updates: Partial<EditorLayer>) => void;
  canvasWidth?: number;
  canvasHeight?: number;
  zoom?: number;
  onDoubleClickText?: (layer: EditorLayer) => void;
  canvasRef?: React.Ref<EditorCanvasRef>;
}

// Single Image Node wrapper to handle HTMLImageElement loading
function CanvasImageItem({
  layer,
  isSelected,
  onSelect,
  onChange,
  onDragMove,
  onDragEnd,
}: {
  layer: EditorLayer;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (updates: Partial<EditorLayer>) => void;
  onDragMove: (e: any) => void;
  onDragEnd: (e: any) => void;
}) {
  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);
  const imageRef = useRef<any>(null);

  useEffect(() => {
    if (!layer.src) return;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = layer.src;
    img.onload = () => {
      setImageObj(img);
    };
  }, [layer.src]);

  if (layer.isHidden) return null;

  return (
    <KonvaImage
      ref={imageRef}
      id={layer.id}
      image={imageObj || undefined}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation || 0}
      opacity={layer.opacity ?? 1}
      scaleX={layer.flipX ? -1 : 1}
      scaleY={layer.flipY ? -1 : 1}
      draggable={!layer.isLocked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={onDragMove}
      onDragEnd={(e) => {
        onChange({
          x: Math.round(e.target.x()),
          y: Math.round(e.target.y()),
        });
        onDragEnd(e);
      }}
      onTransformEnd={(e) => {
        const node = imageRef.current;
        if (!node) return;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(layer.flipX ? -1 : 1);
        node.scaleY(layer.flipY ? -1 : 1);

        onChange({
          x: Math.round(node.x()),
          y: Math.round(node.y()),
          width: Math.max(20, Math.round(node.width() * Math.abs(scaleX))),
          height: Math.max(20, Math.round(node.height() * Math.abs(scaleY))),
          rotation: Math.round(node.rotation()),
        });
      }}
    />
  );
}

// Single Text Node wrapper with optional pill background
function CanvasTextItem({
  layer,
  isSelected,
  onSelect,
  onChange,
  onDragMove,
  onDragEnd,
  onDoubleClick,
}: {
  layer: EditorLayer;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (updates: Partial<EditorLayer>) => void;
  onDragMove: (e: any) => void;
  onDragEnd: (e: any) => void;
  onDoubleClick: () => void;
}) {
  const textRef = useRef<any>(null);

  if (layer.isHidden) return null;

  return (
    <>
      {/* Background pill if styled */}
      {layer.backgroundColor && (
        <KonvaRect
          x={layer.x}
          y={layer.y}
          width={layer.width}
          height={layer.height}
          fill={layer.backgroundColor}
          cornerRadius={layer.borderRadius || 8}
          opacity={layer.opacity ?? 1}
          shadowColor={layer.shadowColor}
          shadowBlur={layer.shadowBlur}
          shadowOffsetX={layer.shadowOffsetX}
          shadowOffsetY={layer.shadowOffsetY}
          listening={false}
        />
      )}
      <KonvaText
        ref={textRef}
        id={layer.id}
        text={layer.text || ""}
        x={layer.x + (layer.padding || 0)}
        y={layer.y + (layer.padding || 0)}
        width={layer.width - (layer.padding ? layer.padding * 2 : 0)}
        fontSize={layer.fontSize || 36}
        fontFamily={layer.fontFamily || "Inter"}
        fontStyle={`${layer.fontWeight === "bold" || layer.fontWeight === "700" ? "bold" : "normal"} ${layer.fontStyle === "italic" ? "italic" : ""}`.trim()}
        fill={layer.fill || "#FFFFFF"}
        align={layer.align || "center"}
        lineHeight={layer.lineHeight || 1.2}
        stroke={layer.stroke}
        strokeWidth={layer.strokeWidth || 0}
        shadowColor={layer.shadowColor}
        shadowBlur={layer.shadowBlur}
        shadowOffsetX={layer.shadowOffsetX}
        shadowOffsetY={layer.shadowOffsetY}
        opacity={layer.opacity ?? 1}
        rotation={layer.rotation || 0}
        draggable={!layer.isLocked}
        onClick={onSelect}
        onTap={onSelect}
        onDblClick={onDoubleClick}
        onDragMove={onDragMove}
        onDragEnd={(e) => {
          onChange({
            x: Math.round(e.target.x() - (layer.padding || 0)),
            y: Math.round(e.target.y() - (layer.padding || 0)),
          });
          onDragEnd(e);
        }}
        onTransformEnd={(e) => {
          const node = textRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          node.scaleX(1);
          node.scaleY(1);

          onChange({
            x: Math.round(node.x() - (layer.padding || 0)),
            y: Math.round(node.y() - (layer.padding || 0)),
            width: Math.max(60, Math.round(node.width() * scaleX + (layer.padding ? layer.padding * 2 : 0))),
            height: Math.max(30, Math.round(node.height())),
            fontSize: Math.max(12, Math.round((layer.fontSize || 36) * scaleX)),
            rotation: Math.round(node.rotation()),
          });
        }}
      />
    </>
  );
}

export const EditorCanvas = forwardRef<EditorCanvasRef, EditorCanvasProps>(
  (
    {
      layers,
      selectedLayerId,
      onSelectLayer,
      onUpdateLayer,
      canvasWidth = 2000,
      canvasHeight = 2000,
      zoom = 0.35,
      onDoubleClickText,
      canvasRef,
    },
    ref
  ) => {
    const stageRef = useRef<any>(null);
    const transformerRef = useRef<any>(null);
    const [mounted, setMounted] = useState(false);
    const [snapLines, setSnapLines] = useState<SnapLine[]>([]);

    useEffect(() => {
      setMounted(true);
    }, []);

    useImperativeHandle(ref || canvasRef, () => ({
      getStageDataUrl: (pixelRatio = 1) => {
        if (!stageRef.current) return null;
        // Deselect transformer for clean export
        if (transformerRef.current) {
          transformerRef.current.nodes([]);
          transformerRef.current.getLayer()?.batchDraw();
        }
        return stageRef.current.toDataURL({
          pixelRatio,
          mimeType: "image/png",
        });
      },
      getStage: () => stageRef.current,
    }));

    // Update Transformer when selection changes
    useEffect(() => {
      if (!transformerRef.current || !stageRef.current) return;
      if (!selectedLayerId) {
        transformerRef.current.nodes([]);
        transformerRef.current.getLayer()?.batchDraw();
        return;
      }

      const selectedLayer = layers.find((l) => l.id === selectedLayerId);
      if (selectedLayer?.isLocked) {
        transformerRef.current.nodes([]);
        transformerRef.current.getLayer()?.batchDraw();
        return;
      }

      const selectedNode = stageRef.current.findOne("#" + selectedLayerId);
      if (selectedNode) {
        transformerRef.current.nodes([selectedNode]);
        transformerRef.current.getLayer()?.batchDraw();
      } else {
        transformerRef.current.nodes([]);
      }
    }, [selectedLayerId, layers]);

    // Alignment guides / Snapping calculation
    const handleDragMove = (e: any) => {
      const node = e.target;
      const SNAP_TOLERANCE = 14;
      const activeGuides: SnapLine[] = [];

      const nodeX = node.x();
      const nodeY = node.y();
      const nodeW = node.width() * Math.abs(node.scaleX());
      const nodeH = node.height() * Math.abs(node.scaleY());
      const nodeCenterX = nodeX + nodeW / 2;
      const nodeCenterY = nodeY + nodeH / 2;

      // 1. Center of canvas snapping
      const canvasCenterX = canvasWidth / 2;
      const canvasCenterY = canvasHeight / 2;

      if (Math.abs(nodeCenterX - canvasCenterX) < SNAP_TOLERANCE) {
        node.x(canvasCenterX - nodeW / 2);
        activeGuides.push({ orientation: "vertical", position: canvasCenterX });
      }

      if (Math.abs(nodeCenterY - canvasCenterY) < SNAP_TOLERANCE) {
        node.y(canvasCenterY - nodeH / 2);
        activeGuides.push({ orientation: "horizontal", position: canvasCenterY });
      }

      // 2. Canvas edges snapping
      if (Math.abs(nodeX) < SNAP_TOLERANCE) {
        node.x(0);
        activeGuides.push({ orientation: "vertical", position: 0 });
      } else if (Math.abs(nodeX + nodeW - canvasWidth) < SNAP_TOLERANCE) {
        node.x(canvasWidth - nodeW);
        activeGuides.push({ orientation: "vertical", position: canvasWidth });
      }

      if (Math.abs(nodeY) < SNAP_TOLERANCE) {
        node.y(0);
        activeGuides.push({ orientation: "horizontal", position: 0 });
      } else if (Math.abs(nodeY + nodeH - canvasHeight) < SNAP_TOLERANCE) {
        node.y(canvasHeight - nodeH);
        activeGuides.push({ orientation: "horizontal", position: canvasHeight });
      }

      setSnapLines(activeGuides);
    };

    const handleDragEnd = () => {
      setSnapLines([]);
    };

    if (!mounted) {
      return (
        <div
          style={{ width: canvasWidth * zoom, height: canvasHeight * zoom }}
          className="flex items-center justify-center image-review-backdrop bg-neutral-backdrop rounded-xl shadow-inner border border-neutral-backdrop-border"
        >
          <span className="text-sm font-medium text-muted-foreground">Loading Canvas...</span>
        </div>
      );
    }

    return (
      <div
        className="relative shadow-2xl rounded-xl overflow-hidden border border-border bg-card"
        style={{
          width: canvasWidth * zoom,
          height: canvasHeight * zoom,
        }}
      >
        <Stage
          ref={stageRef}
          width={canvasWidth * zoom}
          height={canvasHeight * zoom}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={(e) => {
            if (e.target === stageRef.current) {
              onSelectLayer(null);
            }
          }}
        >
          {/* Main Drawing Layer */}
          <Layer>
            {layers.map((layer) => {
              if (layer.type === "image") {
                return (
                  <CanvasImageItem
                    key={layer.id}
                    layer={layer}
                    isSelected={layer.id === selectedLayerId}
                    onSelect={() => onSelectLayer(layer.id)}
                    onChange={(updates) => onUpdateLayer(layer.id, updates)}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                  />
                );
              }
              if (layer.type === "text") {
                return (
                  <CanvasTextItem
                    key={layer.id}
                    layer={layer}
                    isSelected={layer.id === selectedLayerId}
                    onSelect={() => onSelectLayer(layer.id)}
                    onChange={(updates) => onUpdateLayer(layer.id, updates)}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                    onDoubleClick={() => {
                      if (onDoubleClickText) onDoubleClickText(layer);
                    }}
                  />
                );
              }
              return null;
            })}

            {/* Visual Snap Alignment Guides */}
            {snapLines.map((line, idx) => {
              if (line.orientation === "vertical") {
                return (
                  <KonvaLine
                    key={`guide-v-${idx}`}
                    points={[line.position, 0, line.position, canvasHeight]}
                    stroke="#D65A31"
                    strokeWidth={2}
                    dash={[8, 8]}
                    listening={false}
                  />
                );
              } else {
                return (
                  <KonvaLine
                    key={`guide-h-${idx}`}
                    points={[0, line.position, canvasWidth, line.position]}
                    stroke="#D65A31"
                    strokeWidth={2}
                    dash={[8, 8]}
                    listening={false}
                  />
                );
              }
            })}

            {/* Transform Controls */}
            <Transformer
              ref={transformerRef}
              boundBoxFunc={(oldBox, newBox) => {
                // Minimum size limit
                if (newBox.width < 25 || newBox.height < 25) {
                  return oldBox;
                }
                return newBox;
              }}
              borderStroke="#D65A31"
              borderStrokeWidth={2}
              anchorStroke="#D65A31"
              anchorFill="#FFFFFF"
              anchorSize={10}
              anchorCornerRadius={2}
              rotateAnchorOffset={24}
              enabledAnchors={[
                "top-left",
                "top-right",
                "bottom-left",
                "bottom-right",
                "middle-left",
                "middle-right",
                "top-center",
                "bottom-center",
              ]}
            />
          </Layer>
        </Stage>
      </div>
    );
  }
);

EditorCanvas.displayName = "EditorCanvas";
