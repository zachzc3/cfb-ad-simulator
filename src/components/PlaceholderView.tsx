interface PlaceholderViewProps {
  title: string;
  description: string;
  plannedSystems: string[];
}

export function PlaceholderView({ title, description, plannedSystems }: PlaceholderViewProps) {
  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </div>

      <div className="card placeholder-card">
        <span className="placeholder-tag">Ready to build</span>
        <p style={{ fontSize: 14, lineHeight: 1.55 }}>
          This office is wired into the core state and navigation shell. Tell me which mechanics
          you want here and we will build it out step by step.
        </p>
        <ul className="placeholder-list">
          {plannedSystems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
