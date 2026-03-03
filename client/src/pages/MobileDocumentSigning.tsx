import { useState } from 'react';
import { ArrowLeft, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import SignatureCanvas from '@/components/mobile/SignatureCanvas';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useOfflineMode } from '@/hooks/useOfflineMode';
import { useHapticFeedback } from '@/hooks/useTouchGestures';

/**
 * Mobile Document Signing Page
 * 
 * Features:
 * - Document preview
 * - Real-time signature capture
 * - Offline support
 * - Submission tracking
 */

interface Document {
  id: string;
  name: string;
  type: string;
  url: string;
  requiresSignature: boolean;
  status: 'pending' | 'signed' | 'submitted';
}

export default function MobileDocumentSigning() {
  const [documents, setDocuments] = useState<Document[]>([
    {
      id: 'doc_001',
      name: 'Loan Modification Agreement',
      type: 'PDF',
      url: '/documents/modification-agreement.pdf',
      requiresSignature: true,
      status: 'pending',
    },
    {
      id: 'doc_002',
      name: 'Disclosure Statement',
      type: 'PDF',
      url: '/documents/disclosure.pdf',
      requiresSignature: true,
      status: 'pending',
    },
    {
      id: 'doc_003',
      name: 'Terms and Conditions',
      type: 'PDF',
      url: '/documents/terms.pdf',
      requiresSignature: false,
      status: 'pending',
    },
  ]);

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [signatures, setSignatures] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { savePendingSignature, isOnline } = useOfflineMode();
  const { triggerHaptic } = useHapticFeedback();

  const selectedDoc = documents.find((d) => d.id === selectedDocId);
  const signedCount = Object.keys(signatures).length;
  const requiredSignatures = documents.filter((d) => d.requiresSignature).length;
  const allSigned = signedCount === requiredSignatures;

  const handleSignatureCapture = (docId: string, dataUrl: string) => {
    triggerHaptic('heavy');
    setSignatures((prev) => ({
      ...prev,
      [docId]: dataUrl,
    }));

    // Mark document as signed
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status: 'signed' } : d))
    );

    // Save for offline sync
    savePendingSignature({
      documentId: docId,
      signature: dataUrl,
      timestamp: Date.now(),
    });
  };

  const handleSubmitSignatures = async () => {
    if (!allSigned) {
      setSubmitError('Please sign all required documents');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    triggerHaptic('medium');

    try {
      const signatureData = {
        signatures: Object.entries(signatures).map(([docId, signature]) => ({
          documentId: docId,
          signature,
          timestamp: Date.now(),
        })),
      };

      if (isOnline) {
        const response = await fetch('/api/trpc/documents.submitSignatures', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(signatureData),
        });

        if (!response.ok) {
          throw new Error('Failed to submit signatures');
        }

        triggerHaptic('heavy');
        setSubmitSuccess(true);
        setDocuments((prev) =>
          prev.map((d) => (d.requiresSignature ? { ...d, status: 'submitted' } : d))
        );
      } else {
        // Save for offline sync
        savePendingSignature(signatureData);
        setSubmitSuccess(true);
      }
    } catch (error) {
      console.error('Submission error:', error);
      setSubmitError('Failed to submit signatures. Please try again.');
      triggerHaptic('heavy');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Signatures Submitted</h1>
          <p className="text-gray-600 mb-6">
            {isOnline
              ? 'Your signatures have been submitted successfully.'
              : 'Your signatures have been saved and will be submitted when you reconnect.'}
          </p>
          <Button onClick={() => window.history.back()} className="w-full">
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (selectedDoc) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24">
        {/* Header */}
        <div className="sticky top-0 z-20 bg-white border-b border-gray-200">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setSelectedDocId(null)}
              className="p-2 -ml-2 active:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-6 h-6 text-gray-700" />
            </button>
            <h1 className="text-lg font-bold text-gray-900 flex-1 text-center">
              {selectedDoc.name}
            </h1>
            <div className="w-10" />
          </div>
        </div>

        {/* Document Info */}
        <div className="px-4 py-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Document Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Type:</span>
                <span className="font-semibold">{selectedDoc.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Status:</span>
                <span className={`font-semibold ${
                  selectedDoc.status === 'signed' ? 'text-green-600' : 'text-orange-600'
                }`}>
                  {selectedDoc.status === 'signed' ? '✓ Signed' : 'Pending'}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Signature Canvas */}
        <div className="px-4 py-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Your Signature</CardTitle>
              <CardDescription className="text-xs">
                Sign using your finger or stylus
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SignatureCanvas
                width={350}
                height={150}
                onSignatureComplete={(dataUrl) =>
                  handleSignatureCapture(selectedDoc.id, dataUrl)
                }
              />
            </CardContent>
          </Card>
        </div>

        {/* Legal Notice */}
        <div className="px-4 py-3">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              By signing this document electronically, you agree that your signature is legally binding and equivalent to your handwritten signature.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-200">
        <div className="flex items-center justify-between px-4 py-3">
          <button className="p-2 -ml-2 active:bg-gray-100 rounded-lg transition">
            <ArrowLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">Sign Documents</h1>
          <div className="w-10" />
        </div>
      </div>

      {/* Progress */}
      <div className="px-4 py-3">
        <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
          <div className="text-sm font-semibold text-blue-900 mb-2">
            Signatures: {signedCount} of {requiredSignatures}
          </div>
          <div className="w-full bg-blue-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all"
              style={{ width: `${(signedCount / requiredSignatures) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Documents List */}
      <div className="px-4 py-3 space-y-2">
        {documents.map((doc) => (
          <Card
            key={doc.id}
            className={`cursor-pointer transition ${
              doc.status === 'signed' ? 'border-green-200 bg-green-50' : ''
            }`}
            onClick={() => doc.requiresSignature && setSelectedDocId(doc.id)}
          >
            <CardContent className="p-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="font-semibold text-sm text-gray-900 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    {doc.name}
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    {doc.type} • {doc.requiresSignature ? 'Signature required' : 'For review'}
                  </div>
                </div>

                {doc.status === 'signed' && (
                  <div className="text-green-600 font-semibold text-sm">✓</div>
                )}
                {doc.requiresSignature && doc.status !== 'signed' && (
                  <div className="text-orange-600 font-semibold text-sm">→</div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Error Message */}
      {submitError && (
        <div className="mx-4 mt-3">
          <Alert className="bg-red-50 border-red-200">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-xs text-red-800">
              {submitError}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Offline Notice */}
      {!isOnline && (
        <div className="mx-4 mt-3">
          <Alert className="bg-amber-50 border-amber-200">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-xs text-amber-800">
              You are offline. Signatures will be submitted when you reconnect.
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Submit Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3">
        <Button
          onClick={handleSubmitSignatures}
          disabled={!allSigned || isSubmitting}
          className="w-full"
        >
          {isSubmitting ? 'Submitting...' : 'Submit All Signatures'}
        </Button>
      </div>
    </div>
  );
}
