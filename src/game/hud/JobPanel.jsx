/**
 * JobPanel — assign/change/remove a villager's job.
 *
 * Shows all available jobs as clickable cards.
 * Currently assigned job is highlighted.
 * Ineligible jobs are grayed out with their reason shown.
 *
 * Props: { character, jobSystem, onAssign(jobId), onUnassign() }
 */
import { useState } from 'react';
import { JOB_DEFS } from '../data/jobs.js';

export default function JobPanel({ character, jobSystem, onAssign, onUnassign }) {
  const [flash, setFlash] = useState(null); // jobId that just got assigned (green flash)

  if (!character || !jobSystem) return null;

  const handleAssign = (jobId) => {
    if (jobId === 'idle') {
      onUnassign?.();
      return;
    }
    onAssign?.(jobId);
    setFlash(jobId);
    setTimeout(() => setFlash(null), 600);
  };

  const currentJob = character.job;
  const priority = jobSystem.getPriority(character.id);
  const isPaused = jobSystem.isPaused(character.id);

  return (
    <div className="job-panel">
      <div className="section-title">Job Assignment</div>
      {currentJob && (
        <div className="job-card">
          <div className="job-card-info">
            <div className="job-card-name">{JOB_DEFS[currentJob]?.name ?? currentJob}</div>
            <div className="job-card-desc">{isPaused ? 'Paused — villager is not working' : 'Active'}</div>
          </div>
          <label className="job-card-desc">
            Priority
            <select
              value={priority}
              onChange={(event) => jobSystem.setPriority(character.id, event.target.value)}
              style={{ marginLeft: 4 }}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
          <button
            className="job-assign-btn"
            onClick={() => isPaused
              ? jobSystem.resume(character.id)
              : jobSystem.pause(character.id)}
          >
            {isPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      )}
      {Object.values(JOB_DEFS).map((def) => {
        const isCurrent = currentJob === def.id || (def.id === 'idle' && !currentJob);
        const isIdle = def.id === 'idle';

        // Check eligibility (skip for idle — always possible)
        const eligCheck = !isIdle
          ? jobSystem.checkEligibility(character, def.id)
          : { eligible: true, reason: '' };
        const eligible = eligCheck.eligible;
        const reason = eligCheck.reason;
        const isFlashing = flash === def.id;

        const cardClass = [
          'job-card',
          isCurrent ? 'current-job' : '',
          !eligible && !isIdle ? 'ineligible' : '',
          isFlashing ? 'flash-green' : '',
        ].filter(Boolean).join(' ');

        const btnClass = [
          'job-assign-btn',
          isCurrent ? 'current' : '',
        ].filter(Boolean).join(' ');

        const btnLabel = isIdle
          ? (currentJob ? 'Unassign' : 'None')
          : isCurrent
            ? 'Assigned'
            : 'Assign';

        return (
          <div key={def.id} className={cardClass}>
            <span className="job-card-icon">{def.icon}</span>
            <div className="job-card-info">
              <div className="job-card-name">{def.name}</div>
              {!eligible && !isIdle && (
                <div className="job-card-reason">{reason}</div>
              )}
              {(eligible || isIdle) && (
                <div className="job-card-desc">{def.description}</div>
              )}
            </div>
            <button
              className={btnClass}
              disabled={!eligible && !isIdle}
              title={!eligible && !isIdle ? reason : def.description}
              onClick={() => handleAssign(def.id)}
            >
              {btnLabel}
            </button>
          </div>
        );
      })}
    </div>
  );
}
