import ytdl from '@distube/ytdl-core';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url || !ytdl.validateURL(url)) {
    return NextResponse.json(
      { error: 'Invalid or missing YouTube URL' },
      { status: 400 }
    );
  }

  try {
    const info = await ytdl.getInfo(url);
    
    // We want to expose BOTH pre-merged video+audio formats (up to 720p usually)
    // AND high-quality video-only formats (1080p, 4k) which we will merge on the fly with audio.
    const allVideoFormats = ytdl.filterFormats(info.formats, 'video');
    const audioFormats = ytdl.filterFormats(info.formats, 'audioonly');

    const mappedVideoFormats = allVideoFormats
      .filter(f => f.container === 'mp4' || f.container === 'webm') // Focus on common formats
      .map((format) => ({
        itag: format.itag,
        qualityLabel: format.qualityLabel || (format.height ? `${format.height}p` : 'Unknown'),
        container: 'mp4', // We will merge into mp4 using FFmpeg
        hasAudio: format.hasAudio,
        hasVideo: format.hasVideo,
        contentLength: format.contentLength,
      }))
      .sort((a, b) => {
        const qualityA = parseInt(a.qualityLabel) || 0;
        const qualityB = parseInt(b.qualityLabel) || 0;
        return qualityB - qualityA;
      });

    // Get unique video formats based on qualityLabel
    const uniqueVideoFormats = [];
    const seenQualities = new Set();
    for (const format of mappedVideoFormats) {
        if (!seenQualities.has(format.qualityLabel) && format.qualityLabel !== 'Unknown') {
            seenQualities.add(format.qualityLabel);
            uniqueVideoFormats.push(format);
        }
    }

    const mappedAudioFormats = audioFormats
      .map((format) => ({
        itag: format.itag,
        audioBitrate: format.audioBitrate,
        container: 'mp3', // We convert to mp3
        contentLength: format.contentLength,
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0));

    // Deduplicate audio by bitrate
    const uniqueAudioFormats = [];
    const seenBitrates = new Set();
    for (const format of mappedAudioFormats) {
        if (!seenBitrates.has(format.audioBitrate)) {
            seenBitrates.add(format.audioBitrate);
            uniqueAudioFormats.push(format);
        }
    }

    return NextResponse.json({
      title: info.videoDetails.title,
      thumbnail: info.videoDetails.thumbnails[info.videoDetails.thumbnails.length - 1]?.url,
      author: info.videoDetails.author.name,
      videoFormats: uniqueVideoFormats,
      audioFormats: uniqueAudioFormats,
    });
  } catch (error) {
    console.error('Error fetching video info:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch video information' },
      { status: 500 }
    );
  }
}
