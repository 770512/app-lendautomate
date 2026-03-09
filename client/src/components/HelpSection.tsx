import React from 'react';
import { HelpCircle, X, BookOpen } from 'lucide-react';

interface HelpSectionProps {
  title: string;
  content: string;
  videoUrl?: string;
  documentationUrl?: string;
  collapsible?: boolean;
}

/**
 * HelpSection Component
 * 
 * Provides contextual help information for each page.
 * Features:
 * - Collapsible help content
 * - Optional video tutorial link
 * - Optional documentation link
 * - Clean, accessible UI
 * - Responsive design
 */
export const HelpSection: React.FC<HelpSectionProps> = ({
  title,
  content,
  videoUrl,
  documentationUrl,
  collapsible = true,
}) => {
  const [isExpanded, setIsExpanded] = React.useState(!collapsible);

  return (
    <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 flex-1">
          <HelpCircle className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
          <div className="flex-1">
            <button
              onClick={() => collapsible && setIsExpanded(!isExpanded)}
              className="text-left w-full"
            >
              <h3 className="text-lg font-semibold text-blue-900 hover:text-blue-700 transition-colors">
                {title}
              </h3>
            </button>
            
            {isExpanded && (
              <div className="mt-3 space-y-3">
                <p className="text-blue-800 text-sm leading-relaxed">
                  {content}
                </p>
                
                <div className="mt-4 space-y-2">
                  {videoUrl && (
                    <a
                      href={videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium text-sm transition-colors"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M10 0C4.477 0 0 4.477 0 10s4.477 10 10 10 10-4.477 10-10S15.523 0 10 0zm3.7 10.5L8.5 12.8c-.4.3-1 0-1-.5v-4.6c0-.5.6-.8 1-.5l5.2 2.3c.4.2.4.8 0 1z" />
                      </svg>
                      Watch Tutorial
                    </a>
                  )}
                  {documentationUrl && (
                    <a
                      href={documentationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium text-sm transition-colors"
                    >
                      <BookOpen className="w-4 h-4" />
                      View Documentation
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        
        {collapsible && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-blue-600 hover:text-blue-800 transition-colors ml-2"
            aria-label={isExpanded ? 'Collapse help' : 'Expand help'}
          >
            {isExpanded ? (
              <X className="w-5 h-5" />
            ) : (
              <HelpCircle className="w-5 h-5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};

export default HelpSection;
