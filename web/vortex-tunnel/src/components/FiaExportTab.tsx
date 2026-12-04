import React, { useState } from "react";
import type { CircuitId, ExportSetupResult } from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";
import { CheckShieldIcon, CopyIcon, DownloadIcon } from "./Icons";

interface FiaExportTabProps {
  report: ExportSetupResult;
  teamName: string;
  sessionLabel: string;
  notes: string;
  circuitId: CircuitId;
  onChangeTeamName: (v: string) => void;
  onChangeSessionLabel: (v: string) => void;
  onChangeNotes: (v: string) => void;
  onChangeCircuitId: (v: CircuitId) => void;
  t: TranslationDict;
}

const FiaExportTab: React.FC<FiaExportTabProps> = ({
  report,
  teamName,
  sessionLabel,
  notes,
  circuitId,
  onChangeTeamName,
  onChangeSessionLabel,
  onChangeNotes,
  onChangeCircuitId,
  t,
}) => {
  const [copied, setCopied] = useState(false);

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    triggerDownload(JSON.stringify(report, null, 2), `${report.certificate_id}.json`, "application/json;charset=utf-8");
  };

  const handleDownloadCsv = () => {
    triggerDownload(report.csv_telemetry, `${report.certificate_id}.csv`, "text/csv;charset=utf-8");
  };

  const handleCopySpec = async () => {
    const text = [
      `CERTIFICATE: ${report.certificate_id}`,
      `SHA256: ${report.setup_fingerprint_sha256}`,
      `FIA STATUS: ${report.fia_overall_status}`,
      `CIRCUIT: ${report.circuit_prediction.circuit_name}`,
      `PREDICTED LAP: ${report.circuit_prediction.predicted_lap_s.toFixed(3)} s (${report.circuit_prediction.total_delta_s > 0 ? "+" : ""}${report.circuit_prediction.total_delta_s.toFixed(3)} s)`,
      `CL: ${report.aero_snapshot.cl_total.toFixed(4)} | CD: ${report.aero_snapshot.cd_total.toFixed(4)} | L/D: ${report.aero_snapshot.l_over_d.toFixed(3)}`,
      `RIDE HEIGHT: ${report.aero_snapshot.ride_height_mm.toFixed(1)} mm | BALANCE: ${report.aero_snapshot.front_balance_pct.toFixed(2)}% F`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const statusClass =
    report.fia_overall_status === "PASS"
      ? "badge-pass"
      : report.fia_overall_status === "WARN"
        ? "badge-warn"
        : "badge-fail";

  return (
    <div className="workbench-stack">
      {/* HOMOLOGATION HEADER & METADATA FORM */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">{t.fiaTitle}</h3>
            <p className="panel-subtitle">{t.fiaSubtitle}</p>
          </div>
          <div className="export-actions-row">
            <button type="button" className="btn-primary" onClick={handleDownloadJson}>
              <DownloadIcon size={14} />
              <span>{t.downloadJsonBtn}</span>
            </button>
            <button type="button" className="btn-secondary" onClick={handleDownloadCsv}>
              <DownloadIcon size={14} />
              <span>{t.downloadCsvBtn}</span>
            </button>
            <button type="button" className="btn-secondary" onClick={handleCopySpec}>
              <CopyIcon size={14} />
              <span>{copied ? t.copiedToast : t.copySpecBtn}</span>
            </button>
          </div>
        </div>

        <div className="fia-meta-grid">
          <label className="field-group">
            <span className="field-label">{t.teamNameLabel}</span>
            <input
              type="text"
              className="text-input"
              maxLength={80}
              value={teamName}
              onChange={(e) => onChangeTeamName(e.target.value)}
            />
          </label>
          <label className="field-group">
            <span className="field-label">{t.sessionLabelField}</span>
            <input
              type="text"
              className="text-input mono-input"
              maxLength={60}
              value={sessionLabel}
              onChange={(e) => onChangeSessionLabel(e.target.value)}
            />
          </label>
          <label className="field-group">
            <span className="field-label">{t.targetCircuitField}</span>
            <select
              className="text-input"
              value={circuitId}
              onChange={(e) => onChangeCircuitId(e.target.value as CircuitId)}
            >
              <option value="silverstone">Silverstone GP (Balanced)</option>
              <option value="monza">Monza (Low-Drag)</option>
              <option value="monaco">Monaco (High-Downforce)</option>
            </select>
          </label>
          <label className="field-group">
            <span className="field-label">{t.notesField}</span>
            <input
              type="text"
              className="text-input"
              maxLength={300}
              value={notes}
              placeholder="e.g. FP2 low-fuel qualy wing trim"
              onChange={(e) => onChangeNotes(e.target.value)}
            />
          </label>
        </div>

        <div className="certificate-strip">
          <div className="cert-cell">
            <span className="mini-stat-label">{t.certificateLabel}</span>
            <span className="cert-id">{report.certificate_id}</span>
          </div>
          <div className="cert-cell cert-hash-cell">
            <span className="mini-stat-label">{t.fingerprintLabel}</span>
            <span className="cert-hash">{report.setup_fingerprint_sha256}</span>
          </div>
          <div className="cert-cell cert-status-cell">
            <span className="mini-stat-label">{t.overallStatusLabel}</span>
            <span className={`fia-badge ${statusClass}`}>
              <CheckShieldIcon size={14} />
              <span>{report.fia_overall_status}</span>
            </span>
          </div>
        </div>
      </div>

      {/* FIA TECHNICAL COMPLIANCE TABLE */}
      <div className="panel-card">
        <div className="table-scroll-wrap">
          <table className="aero-table">
            <thead>
              <tr>
                <th>{t.checkCodeCol}</th>
                <th>{t.checkParamCol}</th>
                <th>{t.checkMeasuredCol}</th>
                <th>{t.checkLimitCol}</th>
                <th>{t.checkStatusCol}</th>
              </tr>
            </thead>
            <tbody>
              {report.compliance_checks.map((item) => (
                <tr key={item.code}>
                  <td className="mono-strong">{item.code}</td>
                  <td>
                    <div className="param-name">{item.parameter}</div>
                    <div className="param-detail">{item.detail}</div>
                  </td>
                  <td className="mono-cell">{item.measured}</td>
                  <td className="mono-cell">{item.limit}</td>
                  <td>
                    <span
                      className={`fia-badge ${
                        item.status === "PASS" ? "badge-pass" : item.status === "WARN" ? "badge-warn" : "badge-fail"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CSV TELEMETRY PREVIEW */}
      <div className="panel-card">
        <h3 className="panel-title">{t.telemetryPreviewTitle}</h3>
        <pre className="telemetry-code-block">{report.csv_telemetry}</pre>
      </div>
    </div>
  );
};

export default FiaExportTab;
