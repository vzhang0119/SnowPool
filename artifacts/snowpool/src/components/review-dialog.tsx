import { useState } from "react";
import { Star } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateReview, getListRideReviewsQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface ReviewDialogProps {
  rideId: number;
  bookingId: number;
  passengerContact: string;
  destination: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReviewDialog({ rideId, bookingId, passengerContact, destination, open, onOpenChange }: ReviewDialogProps) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const queryClient = useQueryClient();

  const createReview = useCreateReview({
    mutation: {
      onSuccess: () => {
        toast.success("Review submitted! Thanks for your feedback.");
        queryClient.invalidateQueries({ queryKey: getListRideReviewsQueryKey(rideId) });
        onOpenChange(false);
      },
      onError: (error: any) => {
        if (error?.status === 409 || error?.response?.status === 409 || error?.error === "already_reviewed") {
          toast.error("You've already reviewed this ride.");
        } else {
          toast.error("Failed to submit review.");
        }
      }
    }
  });

  const handleSubmit = () => {
    if (rating === 0) {
      toast.error("Please select a rating.");
      return;
    }
    
    createReview.mutate({
      rideId,
      data: {
        bookingId,
        passengerContact,
        rating,
        reviewText: reviewText.trim() || null
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rate your ride to {destination}</DialogTitle>
          <DialogDescription>
            How was your experience?
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-6 flex flex-col items-center gap-6">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                className="p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm transition-colors"
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setRating(star)}
                data-testid={`star-${star}`}
              >
                <Star
                  className={`w-10 h-10 transition-colors ${
                    (hoverRating || rating) >= star
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-muted-foreground/30"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="w-full space-y-2">
            <Textarea
              placeholder="Share your experience (optional)"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              className="resize-none"
              rows={4}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={rating === 0 || createReview.isPending}
            data-testid="submit-review-btn"
          >
            {createReview.isPending ? "Submitting..." : "Submit Review"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
