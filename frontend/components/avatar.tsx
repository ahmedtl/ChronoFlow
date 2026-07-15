import { PROJECT_COLORS } from "@/lib/project-colors";
import type { ProjectMember } from "@/types/project";

interface User {
  name: string;
  initials: string;
  color: string;
}

/** Display data for a project member's avatar. */
export function memberAvatarUser(
  member: Pick<ProjectMember, "userId" | "firstName" | "lastName">,
): User {
  return {
    name: `${member.firstName} ${member.lastName}`,
    initials: `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase(),
    color: PROJECT_COLORS[member.userId % PROJECT_COLORS.length],
  };
}

export function Avatar({
  user,
  size = "sm",
}: {
  user: User;
  size?: "sm" | "md" | "xs";
}) {
  const sz =
    size === "xs"
      ? "w-5 h-5 text-[10px]"
      : size === "sm"
      ? "w-6 h-6 text-xs"
      : "w-8 h-8 text-sm";

  return (
    <div
      className={`${sz} rounded-full flex items-center justify-center font-bold shrink-0 border`}
      style={{
        background: user.color + "20",
        borderColor: user.color + "60",
        color: user.color,
      }}
      title={user.name}
    >
      {user.initials}
    </div>
  );
}
