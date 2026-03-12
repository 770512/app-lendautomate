import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export interface ContextualHelpProps {
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

export const ContextualHelp: React.FC<ContextualHelpProps> = ({
  title,
  content,
  position = 'top',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const positionClasses = {
    top: 'bottom-full mb-2',
    bottom: 'top-full mt-2',
    left: 'right-full mr-2',
    right: 'left-full ml-2',
  };

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center justify-center w-5 h-5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
        aria-label="Help"
      >
        <HelpCircle size={16} />
      </button>

      {isOpen && (
        <div
          className={`absolute z-50 w-64 bg-white rounded-lg shadow-lg border border-gray-200 p-3 ${positionClasses[position]}`}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <h4 className="font-semibold text-sm text-gray-900">{title}</h4>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-gray-600 flex-shrink-0"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">{content}</p>
        </div>
      )}
    </div>
  );
};

// Wrapper for form fields with help
export interface FormFieldWithHelpProps {
  label: string;
  helpTitle?: string;
  helpContent?: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FormFieldWithHelp: React.FC<FormFieldWithHelpProps> = ({
  label,
  helpTitle,
  helpContent,
  required,
  children,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-gray-700">
          {label}
          {required && <span className="text-red-500">*</span>}
        </label>
        {helpTitle && helpContent && (
          <ContextualHelp title={helpTitle} content={helpContent} />
        )}
      </div>
      {children}
    </div>
  );
};

// Glossary tooltip for lending terms
export interface GlossaryTermProps {
  term: string;
  definition: string;
  className?: string;
}

export const GlossaryTerm: React.FC<GlossaryTermProps> = ({
  term,
  definition,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="text-blue-600 hover:text-blue-700 underline decoration-dotted cursor-help"
      >
        {term}
      </button>

      {isOpen && (
        <div className="absolute z-50 w-72 bg-white rounded-lg shadow-lg border border-gray-200 p-3 bottom-full mb-2 left-1/2 transform -translate-x-1/2">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h4 className="font-semibold text-sm text-gray-900">{term}</h4>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-gray-600 flex-shrink-0"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">{definition}</p>
        </div>
      )}
    </div>
  );
};

// Inline help text
export interface InlineHelpProps {
  text: string;
  className?: string;
}

export const InlineHelp: React.FC<InlineHelpProps> = ({
  text,
  className = '',
}) => {
  return (
    <p className={`text-xs text-gray-500 mt-1 ${className}`}>
      {text}
    </p>
  );
};
