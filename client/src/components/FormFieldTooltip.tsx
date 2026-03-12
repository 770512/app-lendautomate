import React, { useState } from 'react';
import { HelpCircle, ExternalLink, Play } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { FormFieldHelp, getFieldHelp } from '@/config/form-help';
import { VIDEO_TUTORIALS } from '@/config/video-tutorials';

interface FormFieldTooltipProps {
  fieldName: string;
  showIcon?: boolean;
  className?: string;
  onLearnMore?: (articleId: string) => void;
  onWatchVideo?: (videoId: string) => void;
}

export const FormFieldTooltip: React.FC<FormFieldTooltipProps> = ({
  fieldName,
  showIcon = true,
  className = '',
  onLearnMore,
  onWatchVideo,
}) => {
  const help = getFieldHelp(fieldName);

  if (!help) {
    return null;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {showIcon ? (
            <button className={`inline-flex items-center justify-center ${className}`}>
              <HelpCircle className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
            </button>
          ) : (
            <span className={`inline-flex items-center gap-1 cursor-help text-muted-foreground hover:text-foreground transition-colors ${className}`}>
              {help.label}
              <HelpCircle className="w-3 h-3" />
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent className="max-w-sm p-4 space-y-3">
          {/* Main Tooltip */}
          <div>
            <p className="text-sm font-medium mb-2">{help.label}</p>
            <p className="text-sm text-muted-foreground">{help.tooltip}</p>
          </div>

          {/* Example */}
          {help.example && (
            <div className="bg-muted/50 p-2 rounded text-xs">
              <p className="font-semibold mb-1">Example:</p>
              <p className="text-muted-foreground">{help.example}</p>
            </div>
          )}

          {/* Learn More Links */}
          <div className="flex flex-col gap-2 pt-2 border-t">
            {help.learnMore && (
              <button
                onClick={() => onLearnMore?.(help.learnMore!)}
                className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                <ExternalLink className="w-3 h-3" />
                Learn more
              </button>
            )}
            {help.videoTutorial && (
              <button
                onClick={() => onWatchVideo?.(help.videoTutorial!)}
                className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-700 font-medium"
              >
                <Play className="w-3 h-3" />
                Watch tutorial
              </button>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

/**
 * Wrapper component for form fields with built-in help tooltip
 */
interface FormFieldWithHelpProps {
  fieldName: string;
  label?: string;
  children: React.ReactNode;
  required?: boolean;
  onLearnMore?: (articleId: string) => void;
  onWatchVideo?: (videoId: string) => void;
}

export const FormFieldWithHelp: React.FC<FormFieldWithHelpProps> = ({
  fieldName,
  label,
  children,
  required = false,
  onLearnMore,
  onWatchVideo,
}) => {
  const help = getFieldHelp(fieldName);
  const displayLabel = label || help?.label || fieldName;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium">
          {displayLabel}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
        <FormFieldTooltip
          fieldName={fieldName}
          showIcon={true}
          onLearnMore={onLearnMore}
          onWatchVideo={onWatchVideo}
        />
      </div>
      {children}
    </div>
  );
};

/**
 * Inline help text component
 */
interface InlineHelpProps {
  fieldName: string;
  className?: string;
}

export const InlineHelp: React.FC<InlineHelpProps> = ({ fieldName, className = '' }) => {
  const help = getFieldHelp(fieldName);

  if (!help) {
    return null;
  }

  return (
    <div className={`mt-1 text-xs text-muted-foreground space-y-1 ${className}`}>
      <p>{help.tooltip}</p>
      {help.example && (
        <p className="font-medium">
          <span className="text-muted-foreground">Example: </span>
          {help.example}
        </p>
      )}
    </div>
  );
};

/**
 * Field help badge for quick reference
 */
interface HelpBadgeProps {
  fieldName: string;
  className?: string;
}

export const HelpBadge: React.FC<HelpBadgeProps> = ({ fieldName, className = '' }) => {
  const help = getFieldHelp(fieldName);

  if (!help) {
    return null;
  }

  return (
    <div className={`inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs border border-blue-200 ${className}`}>
      <HelpCircle className="w-3 h-3" />
      <span>{help.label}</span>
    </div>
  );
};
