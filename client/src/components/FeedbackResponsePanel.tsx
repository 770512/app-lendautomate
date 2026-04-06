import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, AlertCircle, Clock, Loader2 } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

export interface FeedbackResponsePanelProps {
  feedbackId: string;
  userEmail: string;
  userName: string;
  errorMessage: string;
  currentStatus?: string;
  onResponseSubmitted?: () => void;
}

export enum FeedbackResponseStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  WONT_FIX = 'wont_fix',
  DUPLICATE = 'duplicate',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-blue-100 text-blue-800',
  resolved: 'bg-green-100 text-green-800',
  wont_fix: 'bg-red-100 text-red-800',
  duplicate: 'bg-purple-100 text-purple-800',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock className="w-4 h-4" />,
  in_progress: <Loader2 className="w-4 h-4 animate-spin" />,
  resolved: <CheckCircle2 className="w-4 h-4" />,
  wont_fix: <AlertCircle className="w-4 h-4" />,
  duplicate: <AlertCircle className="w-4 h-4" />,
};

export function FeedbackResponsePanel({
  feedbackId,
  userEmail,
  userName,
  errorMessage,
  currentStatus = 'pending',
  onResponseSubmitted,
}: FeedbackResponsePanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<FeedbackResponseStatus>(
    (currentStatus as FeedbackResponseStatus) || FeedbackResponseStatus.PENDING
  );
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitResponse = trpc.feedbackResponses.submitResponse.useMutation();

  const handleSubmit = async () => {
    if (!resolutionNotes.trim()) {
      toast.error('Please enter resolution notes');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitResponse.mutateAsync({
        feedbackId,
        status,
        resolutionNotes,
        internalNotes,
        userEmail,
        userName,
        errorMessage,
      });

      toast.success('Response sent successfully!');
      setResolutionNotes('');
      setInternalNotes('');
      setIsOpen(false);
      onResponseSubmitted?.();
    } catch (error) {
      toast.error('Failed to submit response');
      console.error('Error submitting response:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
        className="gap-2"
      >
        <CheckCircle2 className="w-4 h-4" />
        Respond
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Respond to User Feedback</DialogTitle>
            <DialogDescription>
              Send a response to {userName} regarding their error report
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Feedback Summary */}
            <Card className="bg-slate-50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Error Report Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-xs text-slate-500">User</p>
                  <p className="font-medium">{userName}</p>
                  <p className="text-sm text-slate-600">{userEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Error Message</p>
                  <p className="text-sm font-mono bg-white p-2 rounded border">
                    {errorMessage}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Status Selection */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Response Status</label>
              <Select value={status} onValueChange={(value) => setStatus(value as FeedbackResponseStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FeedbackResponseStatus.PENDING}>
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS.pending}
                      <span>Pending</span>
                    </div>
                  </SelectItem>
                  <SelectItem value={FeedbackResponseStatus.IN_PROGRESS}>
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS.in_progress}
                      <span>In Progress</span>
                    </div>
                  </SelectItem>
                  <SelectItem value={FeedbackResponseStatus.RESOLVED}>
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS.resolved}
                      <span>Resolved</span>
                    </div>
                  </SelectItem>
                  <SelectItem value={FeedbackResponseStatus.WONT_FIX}>
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS.wont_fix}
                      <span>Won't Fix</span>
                    </div>
                  </SelectItem>
                  <SelectItem value={FeedbackResponseStatus.DUPLICATE}>
                    <div className="flex items-center gap-2">
                      {STATUS_ICONS.duplicate}
                      <span>Duplicate</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Resolution Notes (visible to user) */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Resolution Notes (sent to user)</label>
              <Textarea
                placeholder="Describe the resolution or next steps..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="min-h-24"
              />
              <p className="text-xs text-slate-500">
                This message will be sent to the user via email
              </p>
            </div>

            {/* Internal Notes (not sent to user) */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Internal Notes (not sent to user)</label>
              <Textarea
                placeholder="Add internal notes for your team..."
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                className="min-h-20"
              />
            </div>

            {/* Status Badge Preview */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Preview</label>
              <div className="flex items-center gap-2">
                <Badge className={STATUS_COLORS[status]}>
                  <span className="flex items-center gap-1">
                    {STATUS_ICONS[status]}
                    {status.replace('_', ' ').charAt(0).toUpperCase() + status.replace('_', ' ').slice(1)}
                  </span>
                </Badge>
              </div>
            </div>

            {/* Info Alert */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                The user will receive an email with the resolution notes and status update
              </AlertDescription>
            </Alert>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !resolutionNotes.trim()}
                className="gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSubmitting ? 'Sending...' : 'Send Response'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
