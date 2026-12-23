export function Button({ className = '', type = 'button', children, ...props }) {
  return <button className={`button ${className}`.trim()} type={type} {...props}>{children}</button>;
}

export function Card({ className = '', children, ...props }) {
  return <section className={`card ${className}`.trim()} {...props}>{children}</section>;
}

export function Loading({ children = 'Loading…' }) {
  return <p className="status" role="status">{children}</p>;
}

export function ErrorBox({ children }) {
  return <p className="error-box" role="alert">{children}</p>;
}
