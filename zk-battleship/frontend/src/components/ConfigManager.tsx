import React, { useState, useEffect } from "react";
import { SorobanConfig, TESTNET_CONFIG, MAINNET_CONFIG, DEFAULT_CONFIG } from "../lib/config";
import { ContractError, ContractErrorType } from "../lib/errors";
import "./ConfigManager.css";

export interface ConfigManagerProps {
  /**
   * Current configuration
   */
  currentConfig: SorobanConfig;

  /**
   * Callback when configuration is updated
   */
  onConfigChange?: (config: SorobanConfig) => void;

  /**
   * Whether the component is visible
   */
  visible?: boolean;

  /**
   * Whether to show advanced options
   */
  showAdvanced?: boolean;
}

/**
 * ConfigManager Component
 * Allows switching between testnet and mainnet configurations
 * Displays current contract ID and RPC endpoint
 * Validates configuration changes
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5
 */
export const ConfigManager: React.FC<ConfigManagerProps> = ({
  currentConfig,
  onConfigChange,
  visible = true,
  showAdvanced = false,
}) => {
  const [config, setConfig] = useState<SorobanConfig>(currentConfig);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(showAdvanced);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);

  // Update local config when prop changes
  useEffect(() => {
    setConfig(currentConfig);
    setValidationErrors({});
    setSuccessMessage("");
  }, [currentConfig]);

  /**
   * Validate configuration values
   */
  const validateConfig = (testConfig: SorobanConfig): Record<string, string> => {
    const errors: Record<string, string> = {};

    // Validate contract ID
    if (!testConfig.contractId || testConfig.contractId.trim() === "") {
      errors.contractId = "Contract ID is required";
    } else if (!testConfig.contractId.startsWith("C")) {
      errors.contractId = "Contract ID must start with 'C'";
    } else if (testConfig.contractId.length !== 56) {
      errors.contractId = "Contract ID must be 56 characters long";
    }

    // Validate RPC URL
    if (!testConfig.rpcUrl || testConfig.rpcUrl.trim() === "") {
      errors.rpcUrl = "RPC URL is required";
    } else {
      try {
        new URL(testConfig.rpcUrl);
      } catch {
        errors.rpcUrl = "RPC URL must be a valid URL";
      }
    }

    // Validate Horizon URL
    if (!testConfig.horizonUrl || testConfig.horizonUrl.trim() === "") {
      errors.horizonUrl = "Horizon URL is required";
    } else {
      try {
        new URL(testConfig.horizonUrl);
      } catch {
        errors.horizonUrl = "Horizon URL must be a valid URL";
      }
    }

    // Validate network passphrase
    if (!testConfig.networkPassphrase || testConfig.networkPassphrase.trim() === "") {
      errors.networkPassphrase = "Network passphrase is required";
    }

    // Validate network type
    if (!["testnet", "mainnet"].includes(testConfig.network)) {
      errors.network = "Network must be 'testnet' or 'mainnet'";
    }

    return errors;
  };

  /**
   * Handle network switch
   */
  const handleNetworkSwitch = (network: "testnet" | "mainnet") => {
    const newConfig = network === "testnet" ? TESTNET_CONFIG : MAINNET_CONFIG;

    // Check if mainnet config is available
    if (network === "mainnet" && !newConfig.contractId) {
      setValidationErrors({
        network: "Mainnet configuration is not yet available. Please use testnet.",
      });
      return;
    }

    setConfig(newConfig);
    setValidationErrors({});
    setSuccessMessage(`Switched to ${network.toUpperCase()}`);
    setIsEditing(false);

    if (onConfigChange) {
      onConfigChange(newConfig);
    }

    // Clear success message after 3 seconds
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  /**
   * Handle configuration field change
   */
  const handleFieldChange = (field: keyof SorobanConfig, value: string) => {
    const newConfig = { ...config, [field]: value };
    setConfig(newConfig);

    // Clear validation error for this field when user starts editing
    if (validationErrors[field]) {
      const newErrors = { ...validationErrors };
      delete newErrors[field];
      setValidationErrors(newErrors);
    }
  };

  /**
   * Handle save configuration
   */
  const handleSaveConfig = () => {
    const errors = validateConfig(config);

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setValidationErrors({});
    setSuccessMessage("Configuration updated successfully");
    setIsEditing(false);

    if (onConfigChange) {
      onConfigChange(config);
    }

    // Clear success message after 3 seconds
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  /**
   * Handle cancel editing
   */
  const handleCancel = () => {
    setConfig(currentConfig);
    setValidationErrors({});
    setIsEditing(false);
  };

  /**
   * Handle reset to default
   */
  const handleResetToDefault = () => {
    setConfig(DEFAULT_CONFIG);
    setValidationErrors({});
    setSuccessMessage("Reset to default configuration");
    setIsEditing(false);

    if (onConfigChange) {
      onConfigChange(DEFAULT_CONFIG);
    }

    // Clear success message after 3 seconds
    setTimeout(() => setSuccessMessage(""), 3000);
  };

  if (!visible) {
    return null;
  }

  return (
    <div className="config-manager-container">
      <div className="config-manager">
        {/* Header */}
        <div className="config-header">
          <h3>⚙️ Contract Configuration</h3>
          <button
            className="btn-toggle-advanced"
            onClick={() => setShowAdvancedOptions(!showAdvancedOptions)}
            title={showAdvancedOptions ? "Hide advanced options" : "Show advanced options"}
          >
            {showAdvancedOptions ? "▼" : "▶"} Advanced
          </button>
        </div>

        {/* Network Selection */}
        <div className="config-section">
          <label className="config-label">Network</label>
          <div className="network-buttons">
            <button
              className={`network-btn ${config.network === "testnet" ? "active" : ""}`}
              onClick={() => handleNetworkSwitch("testnet")}
              disabled={isEditing}
            >
              TESTNET
            </button>
            <button
              className={`network-btn ${config.network === "mainnet" ? "active" : ""}`}
              onClick={() => handleNetworkSwitch("mainnet")}
              disabled={isEditing || !MAINNET_CONFIG.contractId}
              title={!MAINNET_CONFIG.contractId ? "Mainnet not yet available" : ""}
            >
              MAINNET
            </button>
          </div>
          {validationErrors.network && (
            <div className="error-message">{validationErrors.network}</div>
          )}
        </div>

        {/* Contract ID Display/Edit */}
        <div className="config-section">
          <label className="config-label">Contract ID</label>
          {isEditing ? (
            <div className="config-input-group">
              <input
                type="text"
                className={`config-input ${validationErrors.contractId ? "error" : ""}`}
                value={config.contractId}
                onChange={(e) => handleFieldChange("contractId", e.target.value)}
                placeholder="Contract ID (starts with C)"
              />
              {validationErrors.contractId && (
                <div className="error-message">{validationErrors.contractId}</div>
              )}
            </div>
          ) : (
            <div className="config-display">
              <code className="config-value">{config.contractId || "Not configured"}</code>
            </div>
          )}
        </div>

        {/* RPC Endpoint Display/Edit */}
        <div className="config-section">
          <label className="config-label">RPC Endpoint</label>
          {isEditing ? (
            <div className="config-input-group">
              <input
                type="text"
                className={`config-input ${validationErrors.rpcUrl ? "error" : ""}`}
                value={config.rpcUrl}
                onChange={(e) => handleFieldChange("rpcUrl", e.target.value)}
                placeholder="RPC URL"
              />
              {validationErrors.rpcUrl && (
                <div className="error-message">{validationErrors.rpcUrl}</div>
              )}
            </div>
          ) : (
            <div className="config-display">
              <code className="config-value">{config.rpcUrl}</code>
            </div>
          )}
        </div>

        {/* Advanced Options */}
        {showAdvancedOptions && (
          <>
            {/* Horizon URL */}
            <div className="config-section">
              <label className="config-label">Horizon URL</label>
              {isEditing ? (
                <div className="config-input-group">
                  <input
                    type="text"
                    className={`config-input ${validationErrors.horizonUrl ? "error" : ""}`}
                    value={config.horizonUrl}
                    onChange={(e) => handleFieldChange("horizonUrl", e.target.value)}
                    placeholder="Horizon URL"
                  />
                  {validationErrors.horizonUrl && (
                    <div className="error-message">{validationErrors.horizonUrl}</div>
                  )}
                </div>
              ) : (
                <div className="config-display">
                  <code className="config-value">{config.horizonUrl}</code>
                </div>
              )}
            </div>

            {/* Network Passphrase */}
            <div className="config-section">
              <label className="config-label">Network Passphrase</label>
              {isEditing ? (
                <div className="config-input-group">
                  <input
                    type="text"
                    className={`config-input ${validationErrors.networkPassphrase ? "error" : ""}`}
                    value={config.networkPassphrase}
                    onChange={(e) => handleFieldChange("networkPassphrase", e.target.value)}
                    placeholder="Network passphrase"
                  />
                  {validationErrors.networkPassphrase && (
                    <div className="error-message">{validationErrors.networkPassphrase}</div>
                  )}
                </div>
              ) : (
                <div className="config-display">
                  <code className="config-value">{config.networkPassphrase}</code>
                </div>
              )}
            </div>
          </>
        )}

        {/* Success Message */}
        {successMessage && <div className="success-message">{successMessage}</div>}

        {/* Action Buttons */}
        <div className="config-actions">
          {!isEditing ? (
            <>
              <button
                className="btn-edit"
                onClick={() => setIsEditing(true)}
                title="Edit configuration"
              >
                ✎ EDIT
              </button>
              <button
                className="btn-reset"
                onClick={handleResetToDefault}
                title="Reset to default configuration"
              >
                ↻ RESET
              </button>
            </>
          ) : (
            <>
              <button
                className="btn-save"
                onClick={handleSaveConfig}
                title="Save configuration changes"
              >
                ✓ SAVE
              </button>
              <button
                className="btn-cancel"
                onClick={handleCancel}
                title="Cancel editing"
              >
                ✕ CANCEL
              </button>
            </>
          )}
        </div>

        {/* Info Text */}
        <div className="config-info">
          <p>
            ℹ️ Configuration determines which smart contract and network are used for all
            transactions. Changes take effect immediately.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ConfigManager;
