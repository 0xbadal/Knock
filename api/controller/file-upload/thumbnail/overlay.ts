import { execa } from 'execa';
import sharp from 'sharp';

/**
 * @dev Used to add caption overlay in the thumbnail
 * @param imagePath Path of the thumbnail
 * @param title Text to add as overlay
 * @param outputPath Path of the output thumbnail
 */
export async function addTitleOverlay(
  imagePath: string,
  title: string,
  outputPath: string
): Promise<string> {

  const escapedTitle = title.replace(/:/g, '\\:').replace(/'/g, "\\'");

  const height = await getImageHeight(imagePath);
  if (height < 60) return imagePath; // no overlay, path unchanged

  const boxH = Math.min(120, Math.floor(height * 0.15));
  const textY = Math.floor(boxH * 0.35); // text sits inside the box
  const fontSize = Math.max(12, Math.floor(height * 0.06));

  await execa('ffmpeg', [
    '-i', imagePath,
    '-vf', [
      `drawbox=x=0:y=ih-${boxH}:w=iw:h=${boxH}:color=black@0.6:t=fill`,
      `drawtext=text='${escapedTitle}':fontsize=${fontSize}:fontcolor=white:x=(w-text_w)/2:y=h-${textY}:font=Arial`,
    ].join(','),
    '-q:v', '2',
    '-y',
    outputPath,
  ]);

  return outputPath;
}

/**
 * 
 * @dev It is used to get the height of the image pixel 
 */
async function getImageHeight(imagePath: string): Promise<number> {
  const { height } = await sharp(imagePath).metadata();
  return height ?? 0;
}
