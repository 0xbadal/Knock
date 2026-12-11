import { promises as fs } from 'fs';
import path from 'path';
import { execa } from 'execa';
import { addTitleOverlay } from './overlay';

// ------ Types ------

interface FrameCandidate {
  timestamp: number;
  path: string;
}

interface FrameScore {
  path: string;
  sharpness: number;
  usable: boolean;
}

interface GenerateOptions {
  useSceneDetection?: boolean;
  candidateCount?: number;
  outputWidth?: number;
  outputHeight?: number;
  title?: string | null;
}

// ---- Helpers ----

async function getSceneChangeTimestamps(videoPath: string): Promise<number[]> {
  const { stdout } = await execa('ffmpeg', [
    '-i', videoPath,
    '-vf', 'select=gt(scene,0.3)',
    '-vsync', 'vfr',
    '-f', 'null',
    '-',
  ], { reject: false });

  const matches = stdout.match(/pts_time:(\d+\.?\d*)/g) ?? [];
  return matches.map(m => parseFloat(m.split(':')[1]));
}

async function extractFrameAtTime(
  videoPath: string,
  outputPath: string,
  time: number
): Promise<string> {
  await execa('ffmpeg', [
    '-ss', String(time),
    '-i', videoPath,
    '-frames:v', '1',
    '-q:v', '2',
    '-y',
    outputPath,
  ]);
  return outputPath;
}

async function extractCandidateFrames(
  videoPath: string,
  outputDir: string,
  count: number
): Promise<FrameCandidate[]> {
  const { stdout } = await execa('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    videoPath,
  ]);
  const duration = parseFloat(stdout.trim());
  const step = duration / (count + 1);

  return Promise.all(
    Array.from({ length: count }, (_, i) => {
      const ts = step * (i + 1);
      const p = path.join(outputDir, `cand_${i}.jpg`);
      return extractFrameAtTime(videoPath, p, ts).then(path => ({ timestamp: ts, path }));
    })
  );
}

async function scoreFrames(paths: string[]): Promise<FrameScore[]> {
  return Promise.all(
    paths.map(async (p) => {
      const { stdout } = await execa('ffmpeg', [
        '-i', p,
        '-vf', 'select=gt(scene,0)+metadata=print:file=-',
        '-frames:v', '1',
        '-f', 'null',
        '-',
      ], { reject: false });

      // Use a simple luminance-variance proxy for sharpness
      const { stdout: stats } = await execa('ffmpeg', [
        '-i', p,
        '-vf', 'signalstats,metadata=print',
        '-frames:v', '1',
        '-f', 'null',
        '-',
      ], { reject: false });

      const yavg = /YAVG=(\d+\.?\d*)/.exec(stats);
      const sharpness = yavg ? parseFloat(yavg[1]) : 0;

      return { path: p, sharpness, usable: sharpness > 10 };
    })
  );
}

// ---- Main Pipeline ----

export async function generateBestThumbnail(
  videoPath: string,
  outputDir: string,
  options: GenerateOptions = {}
): Promise<string> {
  const {
    useSceneDetection = true,
    candidateCount = 10,
    outputWidth = 1280,
    outputHeight = 720,
    title = null,
  } = options;

  await fs.mkdir(outputDir, { recursive: true });

  // Get candidate timestamps
  let timestamps: number[] | null = null;
  if (useSceneDetection) {
    const detected = await getSceneChangeTimestamps(videoPath);
    if (detected.length >= 3) timestamps = detected;
  }

  // Extract candidate frames
  const candidates: FrameCandidate[] = timestamps
    ? await Promise.all(
        timestamps.slice(0, candidateCount).map((ts, i) =>
          extractFrameAtTime(videoPath, path.join(outputDir, `cand_${i}.jpg`), ts)
            .then(p => ({ timestamp: ts, path: p }))
        )
      )
    : await extractCandidateFrames(videoPath, outputDir, candidateCount);

  // Score & pick best
  const scores: FrameScore[] = await scoreFrames(candidates.map(c => c.path));
  const usable = scores.filter(s => s.usable).sort((a, b) => b.sharpness - a.sharpness);
  const best = usable[0] ?? scores.sort((a, b) => b.sharpness - a.sharpness)[0];

  // 4. Resize to target dimensions
  const finalPath = path.join(outputDir, 'thumbnail.jpg');
  await execa('ffmpeg', [
    '-i', best.path,
    '-vf',
      `scale=${outputWidth}:${outputHeight}:force_original_aspect_ratio=decrease,pad=${outputWidth}:${outputHeight}:(ow-iw)/2:(oh-ih)/2`,
    '-q:v', '3',
    '-y',
    finalPath,
  ]);

  // Apply title overlay (if provided)
  let outputPath = finalPath;
  if (title) {
    outputPath = path.join(outputDir, 'thumbnail_titled.jpg');
    await addTitleOverlay(finalPath, title, outputPath);
    await fs.unlink(finalPath).catch(() => {});
  }

  // Cleanup candidate frames
  await Promise.all(candidates.map(c => fs.unlink(c.path).catch(() => {})));

  return outputPath;
}   
