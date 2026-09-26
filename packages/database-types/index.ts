import type {
  AppRole,
  AssignmentType,
  ClientDriverReadyNotificationStatus,
  DriverStatus,
  DriverShiftStatus,
  EmailDeliveryStatus,
  EventAccessLinkStatus,
  EventMembershipStatus,
  FitsStandardVehicle,
  IncidentStatus,
  InvitationStatus,
  LocationType,
  StandbyMode,
  TransferEventType,
  TransferPriority,
  TransferStatus,
  VehicleStatus
} from "@veyro/domain";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TableDefinition<Row, Insert = Row, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      organizations: TableDefinition<
        {
          id: string;
          name: string;
          slug: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          name: string;
          slug: string;
          created_at?: string;
          updated_at?: string;
        }
      >;
      profiles: TableDefinition<
        {
          id: string;
          organization_id: string | null;
          role: AppRole;
          full_name: string | null;
          phone: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          organization_id?: string | null;
          role?: AppRole;
          full_name?: string | null;
          phone?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      events: TableDefinition<
        {
          id: string;
          organization_id: string;
          name: string;
          slug: string;
          starts_at: string | null;
          ends_at: string | null;
          timezone: string;
          status: "draft" | "active" | "completed" | "archived";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          name: string;
          slug: string;
          starts_at?: string | null;
          ends_at?: string | null;
          timezone?: string;
          status?: "draft" | "active" | "completed" | "archived";
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      event_memberships: TableDefinition<
        {
          id: string;
          event_id: string;
          user_id: string;
          role: AppRole;
          status: EventMembershipStatus;
          joined_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          user_id: string;
          role: AppRole;
          status?: EventMembershipStatus;
          joined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      event_locations: TableDefinition<
        {
          id: string;
          event_id: string;
          name: string;
          address: string;
          formatted_address: string | null;
          latitude: number;
          longitude: number;
          city: string | null;
          region: string | null;
          postal_code: string | null;
          country: string | null;
          country_code: string | null;
          place_id: string | null;
          geocoding_provider: string | null;
          marker_adjusted: boolean;
          type: LocationType;
          instructions: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          name: string;
          address: string;
          formatted_address?: string | null;
          latitude: number;
          longitude: number;
          city?: string | null;
          region?: string | null;
          postal_code?: string | null;
          country?: string | null;
          country_code?: string | null;
          place_id?: string | null;
          geocoding_provider?: string | null;
          marker_adjusted?: boolean;
          type?: LocationType;
          instructions?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        }
      >;
      vehicles: TableDefinition<
        {
          id: string;
          event_id: string;
          plate: string;
          make: string;
          model: string;
          capacity: number;
          category: string;
          status: VehicleStatus;
          current_driver_id: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          plate: string;
          make: string;
          model: string;
          capacity: number;
          category?: string;
          status?: VehicleStatus;
          current_driver_id?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      drivers: TableDefinition<
        {
          id: string;
          user_id: string;
          event_id: string;
          status: DriverStatus;
          shift_started_at: string | null;
          shift_ends_at: string | null;
          assigned_vehicle_id: string | null;
          standby_location_id: string | null;
          standby_mode: StandbyMode;
          standby_route_description: string | null;
          standby_frequency_minutes: number | null;
          standby_instructions: string | null;
          last_known_latitude: number | null;
          last_known_longitude: number | null;
          last_location_updated_at: string | null;
          active_incident_id: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          event_id: string;
          status?: DriverStatus;
          shift_started_at?: string | null;
          shift_ends_at?: string | null;
          assigned_vehicle_id?: string | null;
          standby_location_id?: string | null;
          standby_mode?: StandbyMode;
          standby_route_description?: string | null;
          standby_frequency_minutes?: number | null;
          standby_instructions?: string | null;
          last_known_latitude?: number | null;
          last_known_longitude?: number | null;
          last_location_updated_at?: string | null;
          active_incident_id?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      driver_shifts: TableDefinition<
        {
          id: string;
          event_id: string;
          driver_id: string;
          user_id: string;
          started_at: string;
          ended_at: string | null;
          duration_seconds: number | null;
          status: DriverShiftStatus;
          started_location_latitude: number | null;
          started_location_longitude: number | null;
          ended_location_latitude: number | null;
          ended_location_longitude: number | null;
          created_at: string;
          updated_at: string;
          tracking_installation_id: string | null;
          tracking_last_sequence: number | null;
          tracking_started_at: string | null;
        },
        {
          id?: string;
          event_id: string;
          driver_id: string;
          user_id: string;
          started_at?: string;
          ended_at?: string | null;
          duration_seconds?: number | null;
          status?: DriverShiftStatus;
          started_location_latitude?: number | null;
          started_location_longitude?: number | null;
          ended_location_latitude?: number | null;
          ended_location_longitude?: number | null;
          created_at?: string;
          updated_at?: string;
          tracking_installation_id?: string | null;
          tracking_last_sequence?: number | null;
          tracking_started_at?: string | null;
        }
      >;
      driver_vehicle_assignments: TableDefinition<
        {
          id: string;
          event_id: string;
          driver_id: string;
          vehicle_id: string;
          assigned_by: string | null;
          assigned_at: string;
          unassigned_at: string | null;
        },
        {
          id?: string;
          event_id: string;
          driver_id: string;
          vehicle_id: string;
          assigned_by?: string | null;
          assigned_at?: string;
          unassigned_at?: string | null;
        }
      >;
      driver_locations: TableDefinition<
        {
          id: string;
          event_id: string;
          driver_id: string;
          latitude: number;
          longitude: number;
          accuracy_meters: number | null;
          heading_degrees: number | null;
          speed_mps: number | null;
          source: "foreground" | "background" | null;
          installation_id: string | null;
          sequence: number | null;
          recorded_at: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          driver_id: string;
          latitude: number;
          longitude: number;
          accuracy_meters?: number | null;
          heading_degrees?: number | null;
          speed_mps?: number | null;
          source?: "foreground" | "background" | null;
          installation_id?: string | null;
          sequence?: number | null;
          recorded_at?: string;
          created_at?: string;
          updated_at?: string;
        }
      >;
      transfers: TableDefinition<
        {
          id: string;
          event_id: string;
          client_id: string;
          passenger_reference: string;
          origin_location_id: string;
          destination_location_id: string;
          requested_pickup_at: string;
          passenger_count: number;
          luggage_count: number;
          fits_standard_vehicle: FitsStandardVehicle;
          requires_capacity_review: boolean;
          is_flight_related: boolean;
          flight_number: string | null;
          airline: string | null;
          flight_scheduled_arrival: string | null;
          flight_terminal: string | null;
          flight_origin: string | null;
          priority: TransferPriority;
          status: TransferStatus;
          assigned_driver_id: string | null;
          assigned_vehicle_id: string | null;
          estimated_pickup_at: string | null;
          estimated_arrival_at: string | null;
          notes: string | null;
          assignment_type: AssignmentType | null;
          assignment_score: number | null;
          assignment_metadata: Json;
          reassignment_reason: string | null;
          routing_provider: string | null;
          routing_distance_meters: number | null;
          routing_duration_seconds: number | null;
          rejection_reason: string | null;
          rejection_note: string | null;
          rejected_at: string | null;
          rejected_by: string | null;
          client_notification_status: EmailDeliveryStatus | null;
          client_notified_at: string | null;
          client_notification_error: string | null;
          driver_arrived_at: string | null;
          client_driver_ready_notification_status: ClientDriverReadyNotificationStatus | null;
          client_driver_ready_notified_at: string | null;
          client_driver_ready_notification_error: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          client_id: string;
          passenger_reference: string;
          origin_location_id: string;
          destination_location_id: string;
          requested_pickup_at: string;
          passenger_count: number;
          luggage_count?: number;
          fits_standard_vehicle?: FitsStandardVehicle;
          requires_capacity_review?: boolean;
          is_flight_related?: boolean;
          flight_number?: string | null;
          airline?: string | null;
          flight_scheduled_arrival?: string | null;
          flight_terminal?: string | null;
          flight_origin?: string | null;
          priority?: TransferPriority;
          status?: TransferStatus;
          assigned_driver_id?: string | null;
          assigned_vehicle_id?: string | null;
          estimated_pickup_at?: string | null;
          estimated_arrival_at?: string | null;
          notes?: string | null;
          assignment_type?: AssignmentType | null;
          assignment_score?: number | null;
          assignment_metadata?: Json;
          reassignment_reason?: string | null;
          routing_provider?: string | null;
          routing_distance_meters?: number | null;
          routing_duration_seconds?: number | null;
          rejection_reason?: string | null;
          rejection_note?: string | null;
          rejected_at?: string | null;
          rejected_by?: string | null;
          client_notification_status?: EmailDeliveryStatus | null;
          client_notified_at?: string | null;
          client_notification_error?: string | null;
          driver_arrived_at?: string | null;
          client_driver_ready_notification_status?: ClientDriverReadyNotificationStatus | null;
          client_driver_ready_notified_at?: string | null;
          client_driver_ready_notification_error?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      transfer_events: TableDefinition<
        {
          id: string;
          transfer_id: string;
          event_type: TransferEventType;
          actor_user_id: string | null;
          metadata: Json;
          created_at: string;
        },
        {
          id?: string;
          transfer_id: string;
          event_type: TransferEventType;
          actor_user_id?: string | null;
          metadata?: Json;
          created_at?: string;
        }
      >;
      transfer_assignment_attempts: TableDefinition<
        {
          id: string;
          transfer_id: string;
          candidate_driver_id: string | null;
          candidate_vehicle_id: string | null;
          status: "proposed" | "confirmed" | "rejected" | "expired" | "failed";
          score: number | null;
          failure_reason: string | null;
          metadata: Json;
          created_at: string;
        },
        {
          id?: string;
          transfer_id: string;
          candidate_driver_id?: string | null;
          candidate_vehicle_id?: string | null;
          status: "proposed" | "confirmed" | "rejected" | "expired" | "failed";
          score?: number | null;
          failure_reason?: string | null;
          metadata?: Json;
          created_at?: string;
        }
      >;
      incidents: TableDefinition<
        {
          id: string;
          event_id: string;
          transfer_id: string | null;
          driver_id: string | null;
          type: string;
          description: string;
          status: IncidentStatus;
          created_at: string;
          resolved_at: string | null;
          resolved_by: string | null;
        },
        {
          id?: string;
          event_id: string;
          transfer_id?: string | null;
          driver_id?: string | null;
          type: string;
          description: string;
          status?: IncidentStatus;
          created_at?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        }
      >;
      event_invitations: TableDefinition<
        {
          id: string;
          event_id: string;
          organization_id: string;
          email: string;
          normalized_email: string;
          role: AppRole;
          status: InvitationStatus;
          token_hash: string;
          expires_at: string;
          invited_by: string | null;
          accepted_by: string | null;
          accepted_at: string | null;
          revoked_at: string | null;
          last_sent_at: string | null;
          email_delivery_status: EmailDeliveryStatus;
          email_delivery_error: string | null;
          resend_count: number;
          preferred_locale: "en" | "es";
          metadata: Json;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          organization_id: string;
          email: string;
          normalized_email: string;
          role: AppRole;
          status?: InvitationStatus;
          token_hash: string;
          expires_at: string;
          invited_by?: string | null;
          accepted_by?: string | null;
          accepted_at?: string | null;
          revoked_at?: string | null;
          last_sent_at?: string | null;
          email_delivery_status?: EmailDeliveryStatus;
          email_delivery_error?: string | null;
          resend_count?: number;
          preferred_locale?: "en" | "es";
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        }
      >;
      event_access_links: TableDefinition<
        {
          id: string;
          event_id: string;
          organization_id: string;
          role: "client";
          status: EventAccessLinkStatus;
          token_hash: string;
          expires_at: string | null;
          max_uses: number | null;
          use_count: number;
          created_by: string | null;
          revoked_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          organization_id: string;
          role?: "client";
          status?: EventAccessLinkStatus;
          token_hash: string;
          expires_at?: string | null;
          max_uses?: number | null;
          use_count?: number;
          created_by?: string | null;
          revoked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      mobile_driver_command_receipts: TableDefinition<
        {
          id: string;
          user_id: string;
          event_id: string;
          command_type: string;
          idempotency_key: string;
          entity_id: string | null;
          response: Json;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          event_id: string;
          command_type: string;
          idempotency_key: string;
          entity_id?: string | null;
          response?: Json;
          created_at?: string;
        }
      >;
      device_installations: TableDefinition<
        {
          id: string;
          user_id: string;
          installation_id: string;
          platform: "android" | "ios";
          expo_push_token: string | null;
          app_version: string;
          locale: "en" | "es";
          enabled: boolean;
          last_seen_at: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          installation_id: string;
          platform: "android" | "ios";
          expo_push_token?: string | null;
          app_version: string;
          locale?: "en" | "es";
          enabled?: boolean;
          last_seen_at?: string;
          created_at?: string;
          updated_at?: string;
        }
      >;
      notification_preferences: TableDefinition<
        {
          id: string;
          user_id: string;
          event_id: string;
          driver_updates_enabled: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          event_id: string;
          driver_updates_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        }
      >;
      notification_outbox: TableDefinition<
        {
          id: string;
          event_id: string;
          target_user_id: string;
          notification_type: string;
          entity_type: string;
          entity_id: string;
          dedupe_key: string;
          title_key: string;
          body_key: string;
          data: Json;
          status: "pending" | "processing" | "sent" | "failed";
          attempt_count: number;
          available_at: string;
          processed_at: string | null;
          last_error_code: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          event_id: string;
          target_user_id: string;
          notification_type: string;
          entity_type: string;
          entity_id: string;
          dedupe_key: string;
          title_key: string;
          body_key: string;
          data?: Json;
          status?: "pending" | "processing" | "sent" | "failed";
          attempt_count?: number;
          available_at?: string;
          processed_at?: string | null;
          last_error_code?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      notification_deliveries: TableDefinition<
        {
          id: string;
          outbox_id: string;
          installation_id: string | null;
          provider: string;
          provider_receipt_id: string | null;
          status: "queued" | "sent" | "failed" | "invalid_token";
          error_code: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          outbox_id: string;
          installation_id?: string | null;
          provider?: string;
          provider_receipt_id?: string | null;
          status: "queued" | "sent" | "failed" | "invalid_token";
          error_code?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      legal_acceptances: TableDefinition<
        {
          id: string;
          user_id: string;
          document_type: "terms" | "privacy" | "driver_location_notice";
          document_version: string;
          action: "accepted" | "acknowledged";
          source: "web" | "mobile";
          event_id: string | null;
          occurred_at: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          document_type: "terms" | "privacy" | "driver_location_notice";
          document_version: string;
          action: "accepted" | "acknowledged";
          source: "web" | "mobile";
          event_id?: string | null;
          occurred_at?: string;
          created_at?: string;
        }
      >;
      auth_audit_logs: TableDefinition<
        {
          id: string;
          event_id: string | null;
          actor_user_id: string | null;
          subject_user_id: string | null;
          action: string;
          metadata: Json;
          created_at: string;
        },
        {
          id?: string;
          event_id?: string | null;
          actor_user_id?: string | null;
          subject_user_id?: string | null;
          action: string;
          metadata?: Json;
          created_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      acknowledge_legal_document: {
        Args: {
          target_document_type: "privacy" | "driver_location_notice";
          target_document_version: string;
          target_source: "web" | "mobile";
          target_event_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["legal_acceptances"]["Row"];
      };
      mobile_client_update_transfer_notes: {
        Args: {
          target_user_id: string;
          target_event_id: string;
          target_transfer_id: string;
          expected_updated_at: string;
          target_notes: string | null;
          target_idempotency_key: string;
        };
        Returns: Json;
      };
      claim_mobile_notification_outbox: {
        Args: { target_limit?: number };
        Returns: Database["public"]["Tables"]["notification_outbox"]["Row"][];
      };
      consume_client_access_link: {
        Args: {
          target_access_link_id: string;
          target_user_id: string;
        };
        Returns: string;
      };
      has_global_role: {
        Args: { required_role: AppRole };
        Returns: boolean;
      };
      has_event_role: {
        Args: { target_event_id: string; required_role: AppRole };
        Returns: boolean;
      };
      is_org_coordinator: {
        Args: { target_organization_id: string };
        Returns: boolean;
      };
      is_event_member: {
        Args: { target_event_id: string };
        Returns: boolean;
      };
      register_mobile_device_installation: {
        Args: {
          target_installation_id: string;
          target_platform: "android" | "ios";
          target_expo_push_token: string;
          target_app_version: string;
          target_locale: "en" | "es";
        };
        Returns: Json;
      };
      disable_mobile_device_installation: {
        Args: { target_installation_id: string };
        Returns: boolean;
      };
      update_current_driver_location: {
        Args: {
          target_event_id: string;
          target_installation_id: string;
          target_sequence: number;
          target_latitude: number;
          target_longitude: number;
          target_accuracy_meters: number | null;
          target_heading_degrees: number | null;
          target_speed_mps: number | null;
          target_recorded_at: string;
          target_source: "foreground" | "background";
        };
        Returns: Json;
      };
      mobile_driver_transition_transfer: {
        Args: {
          target_event_id: string;
          target_transfer_id: string;
          expected_status: TransferStatus;
          next_status: TransferStatus;
          target_idempotency_key: string;
        };
        Returns: Database["public"]["Tables"]["transfers"]["Row"];
      };
      mobile_driver_create_incident: {
        Args: {
          target_event_id: string;
          target_transfer_id: string | null;
          target_type: string;
          target_description: string;
          target_idempotency_key: string;
        };
        Returns: Database["public"]["Tables"]["incidents"]["Row"];
      };
      driver_allowed_transfer_actions: {
        Args: { target_event_id: string; target_transfer_id: string };
        Returns: string[];
      };
      driver_update_transfer_status: {
        Args: { target_transfer_id: string; next_status: TransferStatus };
        Returns: Database["public"]["Tables"]["transfers"]["Row"];
      };
      start_driver_shift: {
        Args: { target_event_id: string };
        Returns: Database["public"]["Tables"]["driver_shifts"]["Row"];
      };
      end_driver_shift: {
        Args: { target_event_id: string };
        Returns: Database["public"]["Tables"]["driver_shifts"]["Row"];
      };
      reject_attention_transfer: {
        Args: {
          target_transfer_id: string;
          target_event_id: string;
          target_rejection_reason: string;
          target_rejection_note: string;
        };
        Returns: Database["public"]["Tables"]["transfers"]["Row"];
      };
      claim_automatic_transfer_assignment: {
        Args: {
          target_transfer_id: string;
          target_event_id: string;
          target_driver_id: string;
          target_vehicle_id: string;
          target_assignment_type: AssignmentType;
          target_estimated_pickup_at: string;
          target_estimated_arrival_at: string;
          target_assignment_score: number;
          target_assignment_metadata: Json;
          target_routing_provider: string;
          target_routing_distance_meters: number;
          target_routing_duration_seconds: number;
          target_required_capacity: number;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
      location_type: LocationType;
      vehicle_status: VehicleStatus;
      driver_status: DriverStatus;
      transfer_status: TransferStatus;
      transfer_priority: TransferPriority;
      fits_standard_vehicle: FitsStandardVehicle;
      standby_mode: StandbyMode;
      assignment_type: AssignmentType;
      transfer_event_type: TransferEventType;
      incident_status: IncidentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
