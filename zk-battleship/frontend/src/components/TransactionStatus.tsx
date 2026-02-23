import React, { useState, useEffect } from "react";
import { TransactionResponse } from "../lib/types";
import "./TransactionStatus.css";

export interface TransactionStatusProps {
  /**
   * Transaction response containing hash, status, and error info
   */
  transaction: TransactionResponse | null;

  /**
   * Callback when retry button is clicked
   */
  onRetry?: () => void;

  /**
   * Whether the retry button should be shown
   */
  showRetry?: boolean;

  /**
   * Custom title for the component
   */
  title?: string;

  /**
   * Whether to show the component (can be used to hide when no transaction)
   */
  visible?: boolean;
}

/**
 * TransactionStatus Component
 * Displays transaction status with pending, confirmed, and failed states
 * Shows transaction hash with link to Stellar Expert
 * Includes retry button for failed transactions
 *
 * Validates: Requirements 5.1, 5.3, 5.4
 */
export const TransactionStatus: React.FC<TransactionStatusProps> = ({
  transaction,
  onRetry,
  showRetry = true,
  title = "Transaction Status",
  visible = true,
}) => {
  const [isLoading, setIsLoading] = useState(false);

  // Don't render if not visible or no transaction
  if (!visible || !transaction) {
    return null;
  }

  const handleRetry = async () => {
    if (onRetry) {
      setIsLoading(true);
      try {
        await onRetry();
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Build Stellar Expert link
  const stellarExpertUrl = `https://stellar.expert/explorer/testnet/tx/${transaction.txHash}`;

  // Determine status display
  const getStatusDisplay = () => {
    switch (transaction.status) {
      case "pending":
        return {
          label: "PENDING",
          icon: "⏳",
          className: "status-pending",
        };
      case "confirmed":
        return {
          label: "CONFIRMED",
          icon: "✓",
          className: "status-confirmed",
        };
      case "failed":
        return {
          label: "FAILED",
          icon: "✕",
          className: "status-failed",
        };
      default:
        return {
          label: "UNKNOWN",
          icon: "?",
          className: "status-unknown",
        };
    }
  };

  const statusDisplay = getStatusDisplay();

  return (
    <div className="transaction-status-container">
      <div className={`transaction-status ${statusDisplay.className}`}>
        {/* Header */}
        <div className="tx-header">
          <h3>{title}</h3>
          <div className={`tx-status-badge ${statusDisplay.className}`}>
            <span className="status-icon">{statusDisplay.icon}</span>
            <span className="status-label">{statusDisplay.label}</span>
          </div>
        </div>

        {/* Transaction Hash */}
        <div className="tx-hash-section">
          <div className="tx-hash-label">Transaction Hash</div>
          <div className="tx-hash-display">
            <code className="tx-hash-value">{transaction.txHash}</code>
            <a
              href={stellarExpertUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tx-link-button"
              title="View on Stellar Expert"
            >
              🔗
            </a>
          </div>
        </div>

        {/* Error Message (if failed) */}
        {transaction.status === "failed" && transaction.error && (
          <div className="tx-error-section">
            <div className="tx-error-label">Error</div>
            <div className="tx-error-message">{transaction.error}</div>
          </div>
        )}

        {/* Result (if confirmed) */}
        {transaction.status === "confirmed" && transaction.result && (
          <div className="tx-result-section">
            <div className="tx-result-label">Result</div>
            <div className="tx-result-value">
              {typeof transaction.result === "string"
                ? transaction.result
                : JSON.stringify(transaction.result, null, 2)}
            </div>
          </div>
        )}

        {/* Timestamp */}
        {transaction.timestamp && (
          <div className="tx-timestamp">
            {new Date(transaction.timestamp).toLocaleTimeString()}
          </div>
        )}

        {/* Retry Button (for failed transactions) */}
        {transaction.status === "failed" && showRetry && onRetry && (
          <button
            className="btn-retry"
            onClick={handleRetry}
            disabled={isLoading}
            title="Retry the transaction"
          >
            {isLoading ? "⏳ RETRYING..." : "🔄 RETRY"}
          </button>
        )}
      </div>
    </div>
  );
};

export default TransactionStatus;
