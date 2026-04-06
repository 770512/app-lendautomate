import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Send } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useToast } from '@/hooks/use-toast';

interface ErrorFeedbackButtonProps {
  errorId: string;
  errorType: string;
  errorMessage: string;
  affectedPage: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

export function ErrorFeedbackButton({
  errorId,
  errorType,
  errorMessage,
  affectedPage,
  severity = 'medium',
}: ErrorFeedbackButtonProps) {
  const [open, setOpen] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const submitFeedback = async () => {
    if (!feedback.trim()) {
      toast({
        title: 'Feedback required',
        description: 'Please provide feedback about this error',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Call tRPC procedure to save feedback
      await trpc.errors.submitFeedback.mutate({
        errorId,
        errorType,
        errorMessage,
        affectedPage,
        severity,
        feedback: feedback.trim(),
        email: email.trim() || undefined,
        isBlocking,
        timestamp: new Date().toISOString(),
      });

      toast({
        title: 'Thank you!',
        description: 'Your feedback has been recorded and will help us prioritize fixes',
      });

      // Reset form
      setFeedback('');
      setEmail('');
      setIsBlocking(false);
      setOpen(false);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to submit feedback. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          title="Report this error"
        >
          <AlertCircle className="w-4 h-4" />
          Report Issue
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Report Error</DialogTitle>
          <DialogDescription>
            Help us fix this issue by providing feedback about what happened
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Error Details */}
          <div className="bg-muted p-3 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Error Type:</span>
              <Badge variant="secondary">{errorType}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Severity:</span>
              <Badge
                variant={
                  severity === 'critical'
                    ? 'destructive'
                    : severity === 'high'
                      ? 'default'
                      : 'secondary'
                }
              >
                {severity}
              </Badge>
            </div>
            <div className="text-sm">
              <span className="font-medium">Page:</span> {affectedPage}
            </div>
            <div className="text-sm text-muted-foreground truncate">
              <span className="font-medium">Message:</span> {errorMessage}
            </div>
          </div>

          {/* Blocking Status */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isBlocking"
              checked={isBlocking}
              onChange={(e) => setIsBlocking(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <label htmlFor="isBlocking" className="text-sm font-medium cursor-pointer">
              This error is blocking me from using the application
            </label>
          </div>

          {/* Email (Optional) */}
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              Email (optional)
            </label>
            <Input
              id="email"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              Provide your email if you'd like us to follow up with you
            </p>
          </div>

          {/* Feedback Textarea */}
          <div className="space-y-2">
            <label htmlFor="feedback" className="text-sm font-medium">
              What happened? *
            </label>
            <Textarea
              id="feedback"
              placeholder="Describe what you were doing when this error occurred, and any steps to reproduce it..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={isSubmitting}
              className="min-h-[120px]"
            />
            <p className="text-xs text-muted-foreground">
              {feedback.length}/500 characters
            </p>
          </div>

          {/* Submit Button */}
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={submitFeedback}
              disabled={isSubmitting || !feedback.trim()}
              className="gap-2"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
