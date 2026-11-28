/**
 * NotificationFeed — shows recent alerts as animated pills on top-right.
 */

/**
 * @param {{ alerts: object[], onDismiss: Function, onLocate: Function }} props
 */
export default function NotificationFeed({ alerts, onDismiss, onLocate }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="notification-feed">
      {alerts.slice(0, 5).map(alert => (
        <div
          key={alert.id}
          className={`notif-pill ${alert.severity}`}
          onClick={() => {
            if (alert.tileX != null && alert.tileY != null) {
              onLocate?.(alert.tileX, alert.tileY);
            }
          }}
        >
          <span style={{ flex: 1 }}>{alert.message}</span>
          <button
            className="notif-dismiss"
            onClick={e => { e.stopPropagation(); onDismiss?.(alert.id); }}
            title="Dismiss"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
