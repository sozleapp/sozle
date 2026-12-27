import { memo } from 'react'

export interface ToastItem {
  id: number
  message: string
}

function ToastHostComponent({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          {t.message}
        </div>
      ))}
    </div>
  )
}

export const ToastHost = memo(ToastHostComponent)
