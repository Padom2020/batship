import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TransactionStatus } from "./TransactionStatus";
import { TransactionResponse } from "../lib/types";

describe("TransactionStatus Component", () => {
  describe("Rendering", () => {
    it("should not render when visible is false", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "pending",
      };

      const { container } = render(
        <TransactionStatus transaction={transaction} visible={false} />
      );

      expect(container.firstChild).toBeNull();
    });

    it("should not render when transaction is null", () => {
      const { container } = render(
        <TransactionStatus transaction={null} visible={true} />
      );

      expect(container.firstChild).toBeNull();
    });

    it("should render pending status with correct styling", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "pending",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("PENDING")).toBeInTheDocument();
      expect(screen.getByText("⏳")).toBeInTheDocument();
    });

    it("should render confirmed status with correct styling", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
        result: { gameId: "game_123" },
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("CONFIRMED")).toBeInTheDocument();
      expect(screen.getByText("✓")).toBeInTheDocument();
    });

    it("should render failed status with correct styling", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Transaction rejected",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("FAILED")).toBeInTheDocument();
      expect(screen.getByText("✕")).toBeInTheDocument();
    });
  });

  describe("Transaction Hash Display", () => {
    it("should display transaction hash", () => {
      const txHash = "abc123def456";
      const transaction: TransactionResponse = {
        txHash,
        status: "pending",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText(txHash)).toBeInTheDocument();
    });

    it("should create correct Stellar Expert link", () => {
      const txHash = "abc123def456";
      const transaction: TransactionResponse = {
        txHash,
        status: "confirmed",
      };

      render(<TransactionStatus transaction={transaction} />);

      const link = screen.getByRole("link");
      expect(link).toHaveAttribute(
        "href",
        `https://stellar.expert/explorer/testnet/tx/${txHash}`
      );
    });

    it("should open Stellar Expert link in new tab", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
      };

      render(<TransactionStatus transaction={transaction} />);

      const link = screen.getByRole("link");
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

  describe("Error Display", () => {
    it("should display error message when transaction fails", () => {
      const errorMsg = "Insufficient balance";
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: errorMsg,
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText(errorMsg)).toBeInTheDocument();
      expect(screen.getByText("Error")).toBeInTheDocument();
    });

    it("should not display error section when no error", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.queryByText("Error")).not.toBeInTheDocument();
    });
  });

  describe("Result Display", () => {
    it("should display result when transaction is confirmed", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
        result: "game_123",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("Result")).toBeInTheDocument();
      expect(screen.getByText("game_123")).toBeInTheDocument();
    });

    it("should display JSON result when result is object", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
        result: { gameId: "game_123", playerId: "player_456" },
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("Result")).toBeInTheDocument();
      expect(screen.getByText(/gameId/)).toBeInTheDocument();
    });

    it("should not display result section when no result", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.queryByText("Result")).not.toBeInTheDocument();
    });
  });

  describe("Retry Button", () => {
    it("should show retry button for failed transactions", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Network error",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          onRetry={() => {}}
          showRetry={true}
        />
      );

      expect(screen.getByText(/RETRY/)).toBeInTheDocument();
    });

    it("should not show retry button when showRetry is false", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Network error",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          onRetry={() => {}}
          showRetry={false}
        />
      );

      expect(screen.queryByText(/RETRY/)).not.toBeInTheDocument();
    });

    it("should not show retry button when onRetry is not provided", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Network error",
      };

      render(
        <TransactionStatus transaction={transaction} showRetry={true} />
      );

      expect(screen.queryByText(/RETRY/)).not.toBeInTheDocument();
    });

    it("should not show retry button for pending transactions", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "pending",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          onRetry={() => {}}
          showRetry={true}
        />
      );

      expect(screen.queryByText(/RETRY/)).not.toBeInTheDocument();
    });

    it("should call onRetry when retry button is clicked", async () => {
      const onRetry = vi.fn();
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Network error",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          onRetry={onRetry}
          showRetry={true}
        />
      );

      const retryButton = screen.getByText(/RETRY/);
      fireEvent.click(retryButton);

      expect(onRetry).toHaveBeenCalled();
    });

    it("should disable retry button while retrying", async () => {
      const onRetry = vi.fn(
        () =>
          new Promise((resolve) => {
            setTimeout(resolve, 100);
          })
      );
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "failed",
        error: "Network error",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          onRetry={onRetry}
          showRetry={true}
        />
      );

      const retryButton = screen.getByText(/RETRY/) as HTMLButtonElement;
      fireEvent.click(retryButton);

      expect(retryButton).toBeDisabled();
    });
  });

  describe("Custom Title", () => {
    it("should display custom title", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "pending",
      };

      render(
        <TransactionStatus
          transaction={transaction}
          title="Game Creation"
        />
      );

      expect(screen.getByText("Game Creation")).toBeInTheDocument();
    });

    it("should display default title when not provided", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "pending",
      };

      render(<TransactionStatus transaction={transaction} />);

      expect(screen.getByText("Transaction Status")).toBeInTheDocument();
    });
  });

  describe("Timestamp Display", () => {
    it("should display timestamp when provided", () => {
      const now = Date.now();
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
        timestamp: now,
      };

      render(<TransactionStatus transaction={transaction} />);

      const timeString = new Date(now).toLocaleTimeString();
      expect(screen.getByText(timeString)).toBeInTheDocument();
    });

    it("should not display timestamp when not provided", () => {
      const transaction: TransactionResponse = {
        txHash: "abc123",
        status: "confirmed",
      };

      const { container } = render(
        <TransactionStatus transaction={transaction} />
      );

      // Check that no timestamp element is rendered
      const timestampElements = container.querySelectorAll(".tx-timestamp");
      expect(timestampElements.length).toBe(0);
    });
  });
});
