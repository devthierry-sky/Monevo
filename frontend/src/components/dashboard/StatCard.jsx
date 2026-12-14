function StatCard({ title, value, type }) {
  return (
    <div className={`stat-card stat-card-${type}`}>
      <p className="stat-card-label">{title}</p>
      <p className="stat-card-value">{value}</p>
    </div>
  )
}

export default StatCard