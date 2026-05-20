import ytdl from '@distube/ytdl-core';
import ffmpeg from 'ffmpeg-static';
import { NextResponse } from 'next/server';
import cp from 'child_process';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const type = searchParams.get('type');
  const itag = searchParams.get('itag');

  if (!url || !type || !itag) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  try {
    const info = await ytdl.getInfo(url);
    const format = info.formats.find(f => f.itag === parseInt(itag));

    if (!format) {
      return NextResponse.json({ error: 'Format not found' }, { status: 404 });
    }

    const title = info.videoDetails.title.replace(/[^a-zA-Z0-9]/g, '_');

    // Create a streaming response
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();

    let ffmpegArgs;
    let contentType;
    let filename;

    if (type === 'audio') {
      contentType = 'audio/mpeg';
      filename = `${title}.mp3`;
      ffmpegArgs = [
        '-i', format.url,
        '-vn', // No video
        '-b:a', `${format.audioBitrate || 128}k`,
        '-c:a', 'libmp3lame',
        '-f', 'mp3',
        'pipe:1'
      ];
    } else {
      contentType = 'video/mp4';
      filename = `${title}.mp4`;
      
      if (format.hasAudio) {
        // If it already has audio, just convert/stream directly
        ffmpegArgs = [
          '-i', format.url,
          '-c', 'copy',
          '-f', 'mp4',
          '-movflags', 'frag_keyframe+empty_moov', 
          'pipe:1'
        ];
      } else {
        // Need to merge with best audio
        const audioFormats = ytdl.filterFormats(info.formats, 'audioonly');
        const bestAudio = audioFormats.sort((a, b) => b.audioBitrate - a.audioBitrate)[0];
        
        if (!bestAudio) {
            throw new Error("Could not find audio track to merge with high quality video");
        }

        ffmpegArgs = [
          '-i', format.url,
          '-i', bestAudio.url,
          '-c', 'copy',
          '-f', 'mp4',
          '-movflags', 'frag_keyframe+empty_moov', 
          'pipe:1'
        ];
      }
    }

    const ffmpegProcess = cp.spawn(ffmpeg, ffmpegArgs, {
      stdio: ['pipe', 'pipe', 'pipe'] // stdin, stdout, stderr
    });

    ffmpegProcess.stdout.on('data', (chunk) => {
      writer.write(chunk);
    });

    ffmpegProcess.stderr.on('data', (data) => {
      console.log(`ffmpeg info: ${data.toString()}`);
    });

    ffmpegProcess.on('close', () => {
      writer.close();
    });

    ffmpegProcess.on('error', (err) => {
      console.error('ffmpeg process error:', err);
      writer.abort(err);
    });

    return new NextResponse(readable, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });

  } catch (error) {
    console.error('Error during download:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process download' },
      { status: 500 }
    );
  }
}
