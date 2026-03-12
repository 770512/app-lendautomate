import React, { useState } from 'react';
import { Play, X, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { VideoTutorial } from '@/config/video-tutorials';

interface VideoTutorialPlayerProps {
  tutorial: VideoTutorial;
  onClose?: () => void;
  showTranscript?: boolean;
}

export const VideoTutorialPlayer: React.FC<VideoTutorialPlayerProps> = ({
  tutorial,
  onClose,
  showTranscript = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showFullTranscript, setShowFullTranscript] = useState(showTranscript);

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-xl">{tutorial.title}</CardTitle>
            <CardDescription className="mt-2">{tutorial.description}</CardDescription>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="ml-4 text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 mt-4">
          <Badge variant="outline">{tutorial.difficulty}</Badge>
          <Badge variant="secondary">{formatDuration(tutorial.duration)}</Badge>
          <Badge variant="secondary">{tutorial.category}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Video Player */}
        <div className="relative w-full bg-black rounded-lg overflow-hidden aspect-video">
          <iframe
            width="100%"
            height="100%"
            src={tutorial.videoUrl}
            title={tutorial.title}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          />
        </div>

        {/* Video Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsPlaying(!isPlaying)}
            >
              <Play className="w-4 h-4 mr-2" />
              {isPlaying ? 'Playing' : 'Play'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsMuted(!isMuted)}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </Button>
          </div>
          <span className="text-sm text-muted-foreground">
            {formatDuration(tutorial.duration)}
          </span>
        </div>

        {/* Tags */}
        {tutorial.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tutorial.tags.map(tag => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Transcript */}
        {tutorial.transcript && (
          <div className="border rounded-lg p-4 bg-muted/50">
            <button
              onClick={() => setShowFullTranscript(!showFullTranscript)}
              className="font-semibold text-sm hover:underline"
            >
              {showFullTranscript ? 'Hide' : 'Show'} Transcript
            </button>
            {showFullTranscript && (
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                {tutorial.transcript}
              </p>
            )}
          </div>
        )}

        {/* Related Articles */}
        {tutorial.relatedArticles && tutorial.relatedArticles.length > 0 && (
          <div className="border-t pt-4">
            <h4 className="font-semibold text-sm mb-2">Related Articles</h4>
            <ul className="space-y-1">
              {tutorial.relatedArticles.map(articleId => (
                <li key={articleId}>
                  <a
                    href={`#article-${articleId}`}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {articleId.replace(/-/g, ' ')}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

/**
 * Video Tutorial Grid Component
 */
interface VideoTutorialGridProps {
  tutorials: VideoTutorial[];
  onSelectTutorial?: (tutorial: VideoTutorial) => void;
}

export const VideoTutorialGrid: React.FC<VideoTutorialGridProps> = ({
  tutorials,
  onSelectTutorial,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {tutorials.map(tutorial => (
        <Card
          key={tutorial.id}
          className="cursor-pointer hover:shadow-lg transition-shadow overflow-hidden"
          onClick={() => onSelectTutorial?.(tutorial)}
        >
          <div className="relative aspect-video bg-muted overflow-hidden group">
            {tutorial.thumbnail && (
              <img
                src={tutorial.thumbnail}
                alt={tutorial.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            )}
            <div className="absolute inset-0 bg-black/40 group-hover:bg-black/50 transition-colors flex items-center justify-center">
              <Play className="w-12 h-12 text-white opacity-80 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
              {Math.floor(tutorial.duration / 60)}:{(tutorial.duration % 60).toString().padStart(2, '0')}
            </span>
          </div>
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm line-clamp-2 mb-2">{tutorial.title}</h3>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
              {tutorial.description}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-xs">
                {tutorial.difficulty}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {tutorial.category}
              </Badge>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
