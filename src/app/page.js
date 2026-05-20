"use client";

import { useState } from "react";
import { Search, Loader2, Download, Video, Music, AlertCircle } from "lucide-react";

export default function Home() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [videoInfo, setVideoInfo] = useState(null);
  const [activeTab, setActiveTab] = useState("video"); // 'video' or 'audio'
  const [downloadingItag, setDownloadingItag] = useState(null);

  const fetchVideoInfo = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    setIsLoading(true);
    setError("");
    setVideoInfo(null);

    try {
      const res = await fetch(`/api/video-info?url=${encodeURIComponent(url)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch video information.");
      }

      setVideoInfo(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (itag, type) => {
    setDownloadingItag(itag);
    
    // Create an invisible anchor to trigger the download
    const downloadUrl = `/api/download?url=${encodeURIComponent(url)}&itag=${itag}&type=${type}`;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Reset loading state after a brief delay
    setTimeout(() => {
      setDownloadingItag(null);
    }, 2000);
  };

  const formatSize = (bytes) => {
    if (!bytes) return "Unknown size";
    const mb = (bytes / (1024 * 1024)).toFixed(2);
    return `${mb} MB`;
  };

  return (
    <main className="min-h-screen p-6 md:p-12 lg:p-24 flex flex-col items-center">
      <div className="w-full max-w-3xl space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500 pb-2">
            Nexus Downloader
          </h1>
          <p className="text-slate-400 text-lg md:text-xl">
            Download your favorite YouTube videos in any format and quality.
          </p>
        </div>

        {/* Input Form */}
        <form onSubmit={fetchVideoInfo} className="relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-slate-400 group-focus-within:text-blue-400 transition-colors" />
          </div>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste YouTube URL here..."
            className="input-glass w-full rounded-2xl py-4 pl-12 pr-32 text-lg"
            required
          />
          <button
            type="submit"
            disabled={isLoading || !url}
            className="absolute inset-y-2 right-2 button-primary px-6 rounded-xl font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              "Search"
            )}
          </button>
        </form>

        {/* Error State */}
        {error && (
          <div className="glass-card p-4 rounded-xl border-red-500/20 bg-red-500/10 flex items-center gap-3 text-red-200">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <p>{error}</p>
          </div>
        )}

        {/* Results */}
        {videoInfo && (
          <div className="glass-card rounded-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* Video Details */}
            <div className="flex flex-col md:flex-row gap-6 p-6 border-b border-slate-700/50">
              <div className="relative w-full md:w-64 aspect-video rounded-xl overflow-hidden shrink-0">
                <img 
                  src={videoInfo.thumbnail} 
                  alt={videoInfo.title}
                  className="object-cover w-full h-full"
                />
              </div>
              <div className="flex flex-col justify-center">
                <h2 className="text-xl font-semibold line-clamp-2" title={videoInfo.title}>
                  {videoInfo.title}
                </h2>
                <p className="text-slate-400 mt-2">{videoInfo.author}</p>
              </div>
            </div>

            {/* Formats and Qualities */}
            <div className="p-6">
              <div className="flex gap-2 p-1 bg-slate-800/50 rounded-xl mb-6 w-max">
                <button
                  onClick={() => setActiveTab("video")}
                  className={`px-6 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-all ${
                    activeTab === "video" 
                      ? "bg-slate-700 text-white shadow-sm" 
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <Video className="h-4 w-4" />
                  Video (MP4)
                </button>
                <button
                  onClick={() => setActiveTab("audio")}
                  className={`px-6 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-all ${
                    activeTab === "audio" 
                      ? "bg-slate-700 text-white shadow-sm" 
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <Music className="h-4 w-4" />
                  Audio (MP3)
                </button>
              </div>

              <div className="space-y-3">
                {activeTab === "video" && videoInfo.videoFormats.length > 0 ? (
                  videoInfo.videoFormats.map((format) => (
                    <div 
                      key={format.itag} 
                      className="flex items-center justify-between p-4 rounded-xl bg-slate-800/30 border border-slate-700/50 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="bg-blue-500/20 text-blue-300 px-3 py-1 rounded-md font-semibold font-mono text-sm">
                          {format.qualityLabel}
                        </div>
                        <span className="text-slate-300 text-sm">{format.container.toUpperCase()}</span>
                      </div>
                      
                      <div className="flex items-center gap-6">
                        <span className="text-slate-400 text-sm hidden sm:inline-block">
                          {formatSize(format.contentLength)}
                        </span>
                        <button
                          onClick={() => handleDownload(format.itag, 'video')}
                          disabled={downloadingItag === format.itag}
                          className="button-primary px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                        >
                          {downloadingItag === format.itag ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          Download
                        </button>
                      </div>
                    </div>
                  ))
                ) : activeTab === "audio" && videoInfo.audioFormats.length > 0 ? (
                  videoInfo.audioFormats.map((format) => (
                    <div 
                      key={format.itag} 
                      className="flex items-center justify-between p-4 rounded-xl bg-slate-800/30 border border-slate-700/50 hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="bg-purple-500/20 text-purple-300 px-3 py-1 rounded-md font-semibold font-mono text-sm">
                          {format.audioBitrate} kbps
                        </div>
                        <span className="text-slate-300 text-sm">MP3</span>
                      </div>
                      
                      <div className="flex items-center gap-6">
                        <span className="text-slate-400 text-sm hidden sm:inline-block">
                          {formatSize(format.contentLength)}
                        </span>
                        <button
                          onClick={() => handleDownload(format.itag, 'audio')}
                          disabled={downloadingItag === format.itag}
                          className="button-primary px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                        >
                          {downloadingItag === format.itag ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          Download
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center p-8 text-slate-400 bg-slate-800/20 rounded-xl border border-slate-700/50">
                    No formats found for this selection.
                  </div>
                )}
              </div>
            </div>

          </div>
        )}
      </div>
    </main>
  );
}
