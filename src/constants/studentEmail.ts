// Students don't have real mailboxes: their login email is derived from the roll number.
export const STUDENT_EMAIL_DOMAIN = 'asaedtech.com';

/** e.g. "USMAN001" -> "usman001@asaedtech.com" */
export const studentEmailFromRollNumber = (rollNumber: string) =>
    `${rollNumber.trim().toLowerCase()}@${STUDENT_EMAIL_DOMAIN}`;
