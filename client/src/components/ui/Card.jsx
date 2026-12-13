import React from "react";

export default function Card({
  as: Component = "section",
  className = "",
  children,
  ...props
}) {
  return (
    <Component className={className} {...props}>
      {children}
    </Component>
  );
}
