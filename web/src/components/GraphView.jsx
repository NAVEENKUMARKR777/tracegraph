import { useEffect, useRef, useState, useCallback } from "react";
import ForceGraph2D from "react-force-graph-2d";

/**
 * Thin wrapper around react-force-graph-2d that handles responsive sizing and applies a
 * consistent look (node color by `node.color`, label-under-node rendering) so every graph
 * view in the app (BOM tree, recall blast radius) shares the same visual language.
 */
export default function GraphView({ nodes, links, height = 420, onNodeClick }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(600);

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const paintNode = useCallback((node, ctx, globalScale) => {
    const label = node.label ?? node.name ?? node.id;
    const fontSize = 12 / globalScale;
    const radius = node.size ?? 5;

    ctx.beginPath();
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
    ctx.fillStyle = node.color ?? "#3aa9ff";
    ctx.fill();
    ctx.lineWidth = 1.5 / globalScale;
    ctx.strokeStyle = "rgba(11,15,20,0.8)";
    ctx.stroke();

    ctx.font = `${fontSize}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(226,232,240,0.85)";
    ctx.fillText(label, node.x, node.y + radius + 2);
  }, []);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-xl border border-ink-700 bg-ink-950/60">
      <ForceGraph2D
        graphData={{ nodes, links }}
        width={width}
        height={height}
        backgroundColor="#00000000"
        nodeCanvasObject={paintNode}
        nodePointerAreaPaint={(node, color, ctx) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(node.x, node.y, (node.size ?? 5) + 3, 0, 2 * Math.PI, false);
          ctx.fill();
        }}
        linkColor={() => "rgba(148,163,184,0.35)"}
        linkWidth={1}
        linkDirectionalArrowLength={3}
        linkDirectionalArrowRelPos={1}
        cooldownTicks={80}
        onNodeClick={onNodeClick}
      />
    </div>
  );
}
