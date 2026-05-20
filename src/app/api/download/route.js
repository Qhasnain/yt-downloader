import youtubedl from 'yt-dlp-exec';
import ffmpeg from 'ffmpeg-static';
import { NextResponse } from 'next/server';
import cp from 'child_process';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const itag = searchParams.get('itag');
  const type = searchParams.get('type') || 'video';

  if (!url || !itag) {
    return NextResponse.json(
      { error: 'Invalid or missing YouTube URL or format itag' },
      { status: 400 }
    );
  }

  try {
    // 1. Get direct URLs for the requested formats
    const info = await youtubedl(url, { dumpSingleJson: true, noWarnings: true });
    const title = (info.title || 'video').replace(/[^\w\s-]/gi, '_');

    const ext = type === 'audio' ? 'mp3' : 'mp4';
    const downloadName = `${title}.${ext}`;

    const headers = new Headers();
    headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(downloadName)}"`);
    headers.set('Content-Type', type === 'audio' ? 'audio/mpeg' : 'video/mp4');

    let ffmpegArgs = [];

    if (type === 'audio') {
      const audioFormat = info.formats.find(f => f.format_id === itag) || info.formats.find(f => f.vcodec === 'none');
      if (!audioFormat) throw new Error('Audio format not found');

      ffmpegArgs = [
        '-i', audioFormat.url,
        '-c:a', 'libmp3lame',
        '-b:a', '128k',
        '-f', 'mp3',
        'pipe:1' // output to stdout
      ];
    } else {
      const videoFormat = info.formats.find(f => f.format_id === itag);
      if (!videoFormat) throw new Error('Video format not found');
      
      // Get best audio format (usually m4a / 140)
      const audioFormats = info.formats.filter(f => f.vcodec === 'none' && f.ext === 'm4a');
      audioFormats.sort((a, b) => (b.abr || 0) - (a.abr || 0));
      const audioFormat = audioFormats[0] || info.formats.find(f => f.vcodec === 'none');

      ffmpegArgs = [
        '-i', videoFormat.url,
      ];
      
      if (audioFormat) {
        ffmpegArgs.push('-i', audioFormat.url);
      }

      ffmpegArgs.push(
        '-c', 'copy', // Copy video and audio codecs without re-encoding
        '-f', 'mp4',
        // Next.js needs a streamable format (frag_keyframe allows streaming mp4 without seeking)
        '-movflags', 'frag_keyframe+empty_moov', 
        'pipe:1'
      );
    }

    // Spawn FFmpeg
    const ffmpegProcess = cp.spawn(ffmpeg, ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'ignore']
    });

    const stream = new ReadableStream({
      start(controller) {
        ffmpegProcess.stdout.on('data', (chunk) => controller.enqueue(chunk));
        ffmpegProcess.stdout.on('end', () => controller.close());
        ffmpegProcess.on('error', (err) => controller.error(err));
        ffmpegProcess.on('close', (code) => {
          if (code !== 0 && code !== null) {
            console.error(`FFmpeg process exited with code ${code}`);
            // Sometimes it errors out if the client closes the connection, which is fine
          }
        });
      },
      cancel() {
        ffmpegProcess.kill();
      }
    });

    return new NextResponse(stream, { headers });
  } catch (error) {
    console.error('Error during download:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process download' },
      { status: 500 }
    );
  }
}
