import type { Person, Subscription } from "./types";
export function removeOwner(personId: string, subscriptions: Subscription[]): Subscription[] {
  throw new Error("not implemented");
}

export function validatePerson(person: Person, people: readonly Person[]): void {
  throw new Error("not implemented");
}
export function validateSubscription(subscription: Subscription, people: readonly Person[]): void {
  throw new Error("not implemented");
}
