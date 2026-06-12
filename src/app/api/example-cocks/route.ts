import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

/**
 * GET /api/example-cocks
 * Scans public/example-cocks/ for SVG files and returns their paths.
 * This makes the example-cocks list dynamic - add a new SVG and it
 * automatically appears in the hero cycling fighters and fallback images.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const dir = path.join(process.cwd(), "public", "example-cocks");
  try {
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".svg"))
      .sort((a, b) => {
        const numA = parseInt(a.replace(".svg", ""), 10);
        const numB = parseInt(b.replace(".svg", ""), 10);
        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
        return a.localeCompare(b);
      })
      .map((f) => `/example-cocks/${f}`);
    return NextResponse.json({ files, count: files.length });
  } catch {
    return NextResponse.json({ files: [], count: 0 });
  }
}
