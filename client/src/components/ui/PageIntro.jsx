import React from "react";

export default function PageIntro({
  eyebrow,
  title,
  description,
  children,
  className = "",
  eyebrowClassName = "eyebrow",
  eyebrowLineClassName = "eyebrow-line",
  titleClassName = "",
  descriptionClassName = "",
  ...props
}) {
  return (
    <section className={className} {...props}>
      <div>
        <div className={eyebrowClassName}>
          <span className={eyebrowLineClassName} />
          {eyebrow}
        </div>
        <h1 className={titleClassName}>{title}</h1>
        <p className={descriptionClassName}>{description}</p>
      </div>
      {children}
    </section>
  );
}
