import React, { useState } from 'react';
import { X, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface HelpModalProps {
  title: string;
  content: string;
  triggerIcon?: boolean;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  title,
  content,
  triggerIcon = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {triggerIcon ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="h-8 w-8 p-0"
          title="Help"
        >
          <HelpCircle className="h-4 w-4 text-muted-foreground hover:text-foreground" />
        </Button>
      ) : null}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5" />
              {title}
            </DialogTitle>
          </DialogHeader>

          <div className="prose prose-sm dark:prose-invert max-w-none">
            <div
              dangerouslySetInnerHTML={{ __html: content }}
              className="space-y-4 text-sm leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default HelpModal;
