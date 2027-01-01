/** A name for agents to call new work by, from its `title`: readable, and its own through the end of `random`. */
export function newWorkId(title: string, random: string): string {
	const words = title
		.normalize("NFKD")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.slice(0, 40)
		.replace(/^-|-$/g, "");
	return `${words === "" ? "work" : words}-${random.slice(-4)}`;
}
