import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../Context/AuthorizationContext.jsx';

import './PlaceReviews.css';

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

const MAX_COMMENT_LENGTH = 2000;
const MAX_REPLY_LENGTH = 1000;

function isBusinessOwner(role) {
    return String(role || '').toLowerCase().includes('business');
}

function StarRow({ value }) {
    return (
        <span
            className="review-stars"
            role="img"
            aria-label={`${value} out of 5 stars`}
        >
            {'★'.repeat(value)}
            {'☆'.repeat(5 - value)}
        </span>
    );
}

function PlaceReviews({ place, onSummaryChange }) {
    const { token } = useAuth();

    const [reviews, setReviews] = useState([]);
    const [summary, setSummary] = useState({ average: null, count: 0 });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    const [upvoted, setUpvoted] = useState([]);
    const [actionError, setActionError] = useState('');

    const [replyOpenId, setReplyOpenId] = useState(null);
    const [replyText, setReplyText] = useState('');
    const [replyError, setReplyError] = useState('');
    const [replying, setReplying] = useState(false);

    const reviewsUrl =
        `${API_BASE_URL}/api/places/${encodeURIComponent(place.id)}/reviews`;

    // Load the reviews whenever the place changes
    useEffect(() => {
        let ignore = false;

        async function loadReviews() {
            setLoading(true);
            setLoadError('');
            try {
                const response = await fetch(reviewsUrl);
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.message || 'Could not load reviews.');
                }
                if (!ignore) {
                    setReviews(data.reviews || []);
                    setSummary({
                        average: data.average_rating,
                        count: data.review_count || 0
                    });
                }
            } catch (err) {
                if (!ignore) {
                    setLoadError(
                        err instanceof TypeError
                            ? 'Issue connecting to the server.'
                            : err.message
                    );
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }

        void loadReviews();
        return () => { ignore = true; };
    }, [reviewsUrl]);

    // Let the details page show the average in its header
    useEffect(() => {
        if (onSummaryChange) onSummaryChange(summary);
    }, [summary, onSummaryChange]);

    async function submitReview() {
        if (rating < 1) {
            setFormError('Please choose a star rating.');
            return;
        }

        setSubmitting(true);
        setFormError('');

        try {
            const response = await fetch(reviewsUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    rating,
                    comment: comment.trim() || null,
                    place: {
                        name: place.name,
                        address: place.address,
                        location: {
                            lat: place.location?.lat,
                            lng: place.location?.lng
                        }
                    }
                })
            });
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Could not post your review.');
            }

            const newCount = summary.count + 1;
            const newAverage =
                ((summary.average || 0) * summary.count + data.review.rating) /
                newCount;

            setReviews((current) => [data.review, ...current]);
            setSummary({ average: newAverage, count: newCount });
            setShowForm(false);
            setRating(0);
            setComment('');
        } catch (err) {
            setFormError(
                err instanceof TypeError
                    ? 'Issue connecting to the server.'
                    : err.message
            );
        } finally {
            setSubmitting(false);
        }
    }

    async function upvoteReview(reviewId) {
        setActionError('');
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/reviews/${reviewId}/upvote`,
                {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` }
                }
            );
            const data = await response.json();

            if (response.status === 409) {
                setUpvoted((current) => [...current, reviewId]);
                setActionError('You already upvoted that review.');
                return;
            }
            if (!response.ok) {
                throw new Error(data.message || 'Could not upvote.');
            }

            setUpvoted((current) => [...current, reviewId]);
            setReviews((current) =>
                current.map((review) =>
                    review.id === reviewId
                        ? { ...review, upvote_count: data.upvote_count }
                        : review
                )
            );
        } catch (err) {
            setActionError(
                err instanceof TypeError
                    ? 'Issue connecting to the server.'
                    : err.message
            );
        }
    }

    async function submitReply(reviewId) {
        const body = replyText.trim();
        if (!body) {
            setReplyError('Write a reply first.');
            return;
        }

        setReplying(true);
        setReplyError('');
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/reviews/${encodeURIComponent(reviewId)}/replies`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ body })
                }
            );
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Could not post your reply.');
            }

            setReviews((current) =>
                current.map((review) =>
                    review.id === reviewId
                        ? { ...review, replies: [...(review.replies || []), data.reply] }
                        : review
                )
            );
            setReplyOpenId(null);
            setReplyText('');
        } catch (err) {
            setReplyError(
                err instanceof TypeError
                    ? 'Issue connecting to the server.'
                    : err.message
            );
        } finally {
            setReplying(false);
        }
    }

    return (
        <section className="place-reviews">
            <div className="reviews-heading">
                <h2>Community Reviews</h2>

                {token ? (
                    !showForm && (
                        <button
                            className="write-review-button"
                            type="button"
                            onClick={() => setShowForm(true)}
                        >
                            + Write a Review
                        </button>
                    )
                ) : (
                    <Link to="/login" className="review-login-link">
                        Log in to write a review
                    </Link>
                )}
            </div>

            {showForm && (
                <form
                    className="review-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submitReview();
                    }}
                >
                    <div
                        className="review-star-picker"
                        role="radiogroup"
                        aria-label="Your rating"
                    >
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                type="button"
                                role="radio"
                                aria-checked={rating === star}
                                aria-label={`${star} star${star > 1 ? 's' : ''}`}
                                className={
                                    star <= rating
                                        ? 'star-button star-button-on'
                                        : 'star-button'
                                }
                                onClick={() => setRating(star)}
                            >
                                {star <= rating ? '★' : '☆'}
                            </button>
                        ))}
                    </div>

                    <textarea
                        className="review-textarea"
                        placeholder="Share your experience (optional)"
                        value={comment}
                        maxLength={MAX_COMMENT_LENGTH}
                        rows={4}
                        onChange={(event) => setComment(event.target.value)}
                    />
                    <p className="review-char-count">
                        {comment.length}/{MAX_COMMENT_LENGTH}
                    </p>

                    {formError && (
                        <p className="review-error" role="alert">
                            {formError}
                        </p>
                    )}

                    <div className="review-form-actions">
                        <button
                            type="submit"
                            className="review-submit"
                            disabled={submitting}
                        >
                            {submitting ? 'Posting...' : 'Post review'}
                        </button>
                        <button
                            type="button"
                            className="review-cancel"
                            onClick={() => {
                                setShowForm(false);
                                setFormError('');
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {actionError && (
                <p className="review-error" role="alert">{actionError}</p>
            )}
            {loading && <p>Loading reviews...</p>}
            {loadError && <p className="review-error" role="alert">{loadError}</p>}

            {!loading && !loadError && reviews.length === 0 && (
                <div className="empty-reviews">
                    <span>☆</span>
                    <h3>Be the first to review!</h3>
                    <p>Share your experience with the Loop community.</p>
                </div>
            )}

            {reviews.length > 0 && (
                <ul className="review-list">
                    {reviews.map((review) => (
                        <li key={review.id} className="review-item">
                            <div className="review-top">
                                <StarRow value={review.rating} />
                                <span className="review-author">
                                    {review.author_name}
                                </span>
                                {review.created_at && (
                                    <span className="review-date">
                                        {new Date(
                                            review.created_at
                                        ).toLocaleDateString()}
                                    </span>
                                )}
                            </div>

                            {review.comment && (
                                <p className="review-comment">
                                    {review.comment}
                                </p>
                            )}

                            <button
                                type="button"
                                className={
                                    upvoted.includes(review.id)
                                        ? 'review-upvote review-upvote-on'
                                        : 'review-upvote'
                                }
                                disabled={!token || upvoted.includes(review.id)}
                                title={
                                    !token
                                        ? 'Log in to upvote'
                                        : upvoted.includes(review.id)
                                            ? 'You marked this as helpful'
                                            : 'Mark this review as helpful'
                                }
                                onClick={() => void upvoteReview(review.id)}
                            >
                                👍 Helpful ({review.upvote_count || 0})
                            </button>

                            {token && replyOpenId !== review.id && (
                                <button
                                    type="button"
                                    className="review-reply-button"
                                    onClick={() => {
                                        setReplyOpenId(review.id);
                                        setReplyText('');
                                        setReplyError('');
                                    }}
                                >
                                    Reply
                                </button>
                            )}

                            {(review.replies || []).length > 0 && (
                                <ul className="review-replies">
                                    {review.replies.map((reply) => (
                                        <li key={reply.id} className="review-reply">
                                            <div className="review-top">
                                                <span className="review-author">
                                                    {reply.author_name}
                                                </span>
                                                {isBusinessOwner(reply.author_role) && (
                                                    <span className="review-owner-badge">
                                                        Business Owner
                                                    </span>
                                                )}
                                                <span className="review-date">
                                                    {new Date(
                                                        reply.created_at
                                                    ).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <p className="review-comment">{reply.body}</p>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {replyOpenId === review.id && (
                                <form
                                    className="reply-form"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        void submitReply(review.id);
                                    }}
                                >
                                    <textarea
                                        className="review-textarea"
                                        placeholder="Write a reply"
                                        value={replyText}
                                        maxLength={MAX_REPLY_LENGTH}
                                        rows={3}
                                        onChange={(event) =>
                                            setReplyText(event.target.value)
                                        }
                                    />
                                    {replyError && (
                                        <p className="review-error" role="alert">
                                            {replyError}
                                        </p>
                                    )}
                                    <div className="review-form-actions">
                                        <button
                                            type="submit"
                                            className="review-submit"
                                            disabled={replying}
                                        >
                                            {replying ? 'Posting...' : 'Post reply'}
                                        </button>
                                        <button
                                            type="button"
                                            className="review-cancel"
                                            onClick={() => setReplyOpenId(null)}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default PlaceReviews;