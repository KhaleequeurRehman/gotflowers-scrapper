export interface OnfleetMetadata {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  value: string | number | boolean | object;
  visibility: Array<'api' | 'dashboard'>;
}

export interface OnfleetAddress {
  unparsed: string;
  apartment?: string;
}

export interface OnfleetDestination {
  address: OnfleetAddress;
  notes?: string;
}

export interface OnfleetRecipient {
  name: string;
  phone: string;
  notes?: string;
  skipSMSNotifications?: boolean;
}

export interface OnfleetCustomField {
  key: string;
  value: string | number | boolean;
}

export interface OnfleetCreateTaskPayload {
  destination: OnfleetDestination;
  recipients: [OnfleetRecipient];
  notes?: string;
  metadata?: OnfleetMetadata[];
  customFields?: OnfleetCustomField[];
}

export interface OnfleetTask {
  id: string;
  shortId: string;
  trackingURL: string;
  state: number;
  notes: string;
  destination: {
    id: string;
    address: OnfleetAddress & {
      number: string;
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  };
  recipients: Array<{
    id: string;
    name: string;
    phone: string;
  }>;
  metadata: OnfleetMetadata[];
  createdAt: number;
  updatedAt: number;
}

export interface OnfleetTaskResult {
  success: boolean;
  task?: OnfleetTask;
  error?: string;
}
