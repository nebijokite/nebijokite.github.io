function ProjectCard({ project, onOpen }) {
  const isInDevelopment =
    project.statusType === "development" ||
    project.statusType === "in-development" ||
    project.status === "В разработке";

  return (
    <article className={`project-card ${isInDevelopment ? "project-card--disabled" : ""}`}>
      <div className="project-card__image-wrap">
        {project.image ? (
          <img className="project-card__image" src={project.image} alt="" loading="lazy" />
        ) : (
          <div className="project-card__ph" aria-hidden="true" />
        )}

        {!isInDevelopment && (
          <div className="project-card__overlay" aria-hidden="true">
            <span>{project.protected ? "Открыть проект" : "Смотреть проект"}</span>
            <span className="project-card__arrow">↗</span>
          </div>
        )}
      </div>

      <div className="project-card__info">
        <div className="project-card__title-row">
          <h3>
            {/* Кнопка внутри заголовка растягивается на всю карточку */}
            <button
              className="project-card__button"
              type="button"
              onClick={() => onOpen(project)}
              disabled={isInDevelopment}
              aria-label={
                isInDevelopment
                  ? `Проект ${project.title} находится в разработке`
                  : `Открыть проект ${project.title}`
              }
            >
              {project.title}
            </button>
          </h3>

          {project.status && (
            <span className={`project-card__status project-card__status--${project.statusType}`}>
              <span className="project-card__status-dot" />
              {project.status}
            </span>
          )}
        </div>

        <p>{project.description}</p>

        {project.tags?.length > 0 && (
          <div className="project-card__meta">
            {project.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export default ProjectCard;
