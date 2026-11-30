/**
 * Sends emails one after another (mail servers throttle bursts) and tries every one, so a
 * failed client email never costs the studio its alert. Throws afterwards if any failed.
 */
export async function sendEach(...sends: Array<() => Promise<unknown>>): Promise<void> {
  const failures: unknown[] = [];
  for (const send of sends) {
    try {
      await send();
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) throw new AggregateError(failures, "Several emails failed");
}
