import youtubedl from 'yt-dlp-exec';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json(
      { error: 'Invalid or missing YouTube URL' },
      { status: 400 }
    );
  }

  try {
    const info = await youtubedl(url, {
      dumpSingleJson: true,
      noCheckCertificates: true,
      noWarnings: true,
      preferFreeFormats: true,
      addHeader: [
        'referer:youtube.com',
        'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36'
      ]
    });

    const videoFormats = [];
    const audioFormats = [];
    const seenVideoQualities = new Set();
    const seenAudioBitrates = new Set();

    if (info.formats) {
      // Sort formats to prioritize better codecs/qualities
      const sortedFormats = [...info.formats].sort((a, b) => (b.height || 0) - (a.height || 0));

      sortedFormats.forEach(f => {
        // Handle Video Formats (we prefer mp4)
        if (f.vcodec !== 'none' && f.ext === 'mp4') {
          const quality = f.height ? `${f.height}p` : f.format_note;
          if (quality && !seenVideoQualities.has(quality)) {
            seenVideoQualities.add(quality);
            videoFormats.push({
              itag: f.format_id,
              qualityLabel: quality,
              container: f.ext,
              contentLength: f.filesize || f.filesize_approx,
            });
          }
        }
        
        // Handle Audio Formats (we prefer m4a or mp3 to be converted later, yt-dlp will convert to mp3 if we ask)
        if (f.vcodec === 'none' && f.acodec !== 'none') {
          const bitrate = Math.round(f.abr) || 128;
          if (!seenAudioBitrates.has(bitrate)) {
            seenAudioBitrates.add(bitrate);
            audioFormats.push({
              itag: f.format_id,
              audioBitrate: bitrate,
              container: 'mp3', // We'll force conversion to mp3 in the download route
              contentLength: f.filesize || f.filesize_approx,
            });
          }
        }
      });
    }

    // Sort audio formats by bitrate descending
    audioFormats.sort((a, b) => b.audioBitrate - a.audioBitrate);
    // Sort video formats by height descending
    videoFormats.sort((a, b) => parseInt(b.qualityLabel) - parseInt(a.qualityLabel));

    return NextResponse.json({
      title: info.title,
      thumbnail: info.thumbnail,
      author: info.uploader || info.channel,
      videoFormats,
      audioFormats,
    });
  } catch (error) {
    console.error('Error fetching video info:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch video information' },
      { status: 500 }
    );
  }
}
