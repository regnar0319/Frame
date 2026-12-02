export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      application_notes: {
        Row: {
          application_id: string
          author_id: string
          body: string
          created_at: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          author_id: string
          body: string
          created_at?: string | null
          id?: string
        }
        Update: {
          application_id?: string
          author_id?: string
          body?: string
          created_at?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarks: {
        Row: {
          created_at: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["bookmark_target"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["bookmark_target"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          target_id?: string
          target_type?: Database["public"]["Enums"]["bookmark_target"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collective_members: {
        Row: {
          collective_id: string
          is_admin: boolean | null
          joined_at: string | null
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          collective_id: string
          is_admin?: boolean | null
          joined_at?: string | null
          profile_id: string
        }
        Update: {
          collective_id?: string
          is_admin?: boolean | null
          joined_at?: string | null
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collective_members_collective_id_fkey"
            columns: ["collective_id"]
            isOneToOne: false
            referencedRelation: "collectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collective_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collectives: {
        Row: {
          about: string | null
          cover_url: string | null
          created_at: string | null
          created_by: string | null
          focus: string | null
          id: string
          members_count: number | null
          name: string
          region: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          cover_url?: string | null
          created_at?: string | null
          created_by?: string | null
          focus?: string | null
          id?: string
          members_count?: number | null
          name: string
          region?: string | null
          slug: string
        }
        Update: {
          about?: string | null
          cover_url?: string | null
          created_at?: string | null
          created_by?: string | null
          focus?: string | null
          id?: string
          members_count?: number | null
          name?: string
          region?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "collectives_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string | null
          id: string
          likes_count: number | null
          parent_id: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string | null
          id?: string
          likes_count?: number | null
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string | null
          id?: string
          likes_count?: number | null
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          addressee_id: string
          created_at: string | null
          id: string
          note: string | null
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"] | null
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string | null
          id?: string
          note?: string | null
          requester_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"] | null
        }
        Update: {
          addressee_id?: string
          created_at?: string | null
          id?: string
          note?: string | null
          requester_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "connections_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          conversation_id: string
          last_read_at: string | null
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string | null
          profile_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string | null
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string | null
          id: string
          job_application_id: string | null
          kind: string | null
          last_message_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          job_application_id?: string | null
          kind?: string | null
          last_message_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          job_application_id?: string | null
          kind?: string | null
          last_message_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_job_application_id_fkey"
            columns: ["job_application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_packs: {
        Row: {
          credits: number
          id: number
          is_active: boolean | null
          price_paise: number
          tagline: string | null
        }
        ComputedFields: never
        Insert: {
          credits: number
          id: number
          is_active?: boolean | null
          price_paise: number
          tagline?: string | null
        }
        Update: {
          credits?: number
          id?: number
          is_active?: boolean | null
          price_paise?: number
          tagline?: string | null
        }
        Relationships: []
      }
      credit_products: {
        Row: {
          code: string
          cost: number
          description: string
          is_active: boolean | null
        }
        ComputedFields: never
        Insert: {
          code: string
          cost: number
          description: string
          is_active?: boolean | null
        }
        Update: {
          code?: string
          cost?: number
          description?: string
          is_active?: boolean | null
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string | null
          id: number
          profile_id: string
          reason: string | null
          reference_id: string | null
          type: Database["public"]["Enums"]["credit_txn_type"]
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string | null
          id?: number
          profile_id: string
          reason?: string | null
          reference_id?: string | null
          type: Database["public"]["Enums"]["credit_txn_type"]
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string | null
          id?: number
          profile_id?: string
          reason?: string | null
          reference_id?: string | null
          type?: Database["public"]["Enums"]["credit_txn_type"]
        }
        Relationships: [
          {
            foreignKeyName: "credit_transactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          id: number
          name: string
          sample_roles: string[]
          slug: string
        }
        ComputedFields: never
        Insert: {
          id: number
          name: string
          sample_roles?: string[]
          slug: string
        }
        Update: {
          id?: number
          name?: string
          sample_roles?: string[]
          slug?: string
        }
        Relationships: []
      }
      experiences: {
        Row: {
          company: string | null
          description: string | null
          end_date: string | null
          id: string
          profile_id: string
          start_date: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          profile_id: string
          start_date?: string | null
          title: string
        }
        Update: {
          company?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          profile_id?: string
          start_date?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiences_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string | null
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string | null
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      introductions: {
        Row: {
          created_at: string | null
          credits_spent: number
          id: string
          message: string | null
          recipient_id: string
          responded_at: string | null
          sender_id: string
          status: Database["public"]["Enums"]["intro_status"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          credits_spent: number
          id?: string
          message?: string | null
          recipient_id: string
          responded_at?: string | null
          sender_id: string
          status?: Database["public"]["Enums"]["intro_status"] | null
        }
        Update: {
          created_at?: string | null
          credits_spent?: number
          id?: string
          message?: string | null
          recipient_id?: string
          responded_at?: string | null
          sender_id?: string
          status?: Database["public"]["Enums"]["intro_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "introductions_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "introductions_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          applicant_id: string
          cover_note: string | null
          created_at: string | null
          id: string
          interview_at: string | null
          job_id: string
          status: Database["public"]["Enums"]["application_status"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          cover_note?: string | null
          created_at?: string | null
          id?: string
          interview_at?: string | null
          job_id: string
          status?: Database["public"]["Enums"]["application_status"] | null
          updated_at?: string | null
        }
        Update: {
          applicant_id?: string
          cover_note?: string | null
          created_at?: string | null
          id?: string
          interview_at?: string | null
          job_id?: string
          status?: Database["public"]["Enums"]["application_status"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          category_label: string | null
          city: string | null
          compensation: Database["public"]["Enums"]["comp_type"] | null
          created_at: string | null
          currency: string | null
          department_id: number | null
          description: string
          duration_text: string | null
          engagement: Database["public"]["Enums"]["engagement_type"] | null
          expires_at: string | null
          id: string
          languages: string[] | null
          min_experience_years: number | null
          organization_id: string
          pay_max: number | null
          pay_min: number | null
          pay_unit: Database["public"]["Enums"]["pay_unit"] | null
          posted_by: string
          project_id: string | null
          requirements: string[] | null
          start_date: string | null
          state: string | null
          status: Database["public"]["Enums"]["job_status"] | null
          tagline: string | null
          title: string
          updated_at: string | null
          work_mode: Database["public"]["Enums"]["work_mode"] | null
        }
        ComputedFields: never
        Insert: {
          category_label?: string | null
          city?: string | null
          compensation?: Database["public"]["Enums"]["comp_type"] | null
          created_at?: string | null
          currency?: string | null
          department_id?: number | null
          description: string
          duration_text?: string | null
          engagement?: Database["public"]["Enums"]["engagement_type"] | null
          expires_at?: string | null
          id?: string
          languages?: string[] | null
          min_experience_years?: number | null
          organization_id: string
          pay_max?: number | null
          pay_min?: number | null
          pay_unit?: Database["public"]["Enums"]["pay_unit"] | null
          posted_by: string
          project_id?: string | null
          requirements?: string[] | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"] | null
          tagline?: string | null
          title: string
          updated_at?: string | null
          work_mode?: Database["public"]["Enums"]["work_mode"] | null
        }
        Update: {
          category_label?: string | null
          city?: string | null
          compensation?: Database["public"]["Enums"]["comp_type"] | null
          created_at?: string | null
          currency?: string | null
          department_id?: number | null
          description?: string
          duration_text?: string | null
          engagement?: Database["public"]["Enums"]["engagement_type"] | null
          expires_at?: string | null
          id?: string
          languages?: string[] | null
          min_experience_years?: number | null
          organization_id?: string
          pay_max?: number | null
          pay_min?: number | null
          pay_unit?: Database["public"]["Enums"]["pay_unit"] | null
          posted_by?: string
          project_id?: string | null
          requirements?: string[] | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["job_status"] | null
          tagline?: string | null
          title?: string
          updated_at?: string | null
          work_mode?: Database["public"]["Enums"]["work_mode"] | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_posted_by_fkey"
            columns: ["posted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          created_at: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["like_target"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          target_id?: string
          target_type?: Database["public"]["Enums"]["like_target"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          created_at: string | null
          duration_seconds: number | null
          height: number | null
          id: string
          kind: Database["public"]["Enums"]["media_kind"]
          owner_id: string
          storage_path: string
          thumbnail_url: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_seconds?: number | null
          height?: number | null
          id?: string
          kind: Database["public"]["Enums"]["media_kind"]
          owner_id: string
          storage_path: string
          thumbnail_url?: string | null
          width?: number | null
        }
        Update: {
          created_at?: string | null
          duration_seconds?: number | null
          height?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["media_kind"]
          owner_id?: string
          storage_path?: string
          thumbnail_url?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_url: string | null
          body: string | null
          conversation_id: string
          created_at: string | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          body?: string | null
          conversation_id: string
          created_at?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          attachment_url?: string | null
          body?: string | null
          conversation_id?: string
          created_at?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean | null
          recipient_id: string
          type: Database["public"]["Enums"]["notif_type"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean | null
          recipient_id: string
          type: Database["public"]["Enums"]["notif_type"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean | null
          recipient_id?: string
          type?: Database["public"]["Enums"]["notif_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      org_reviews: {
        Row: {
          comment: string | null
          communication_rating: number
          created_at: string
          environment_rating: number
          id: string
          organization_id: string
          payment_rating: number
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          communication_rating: number
          created_at?: string
          environment_rating: number
          id?: string
          organization_id: string
          payment_rating: number
          reviewer_id: string
        }
        Update: {
          comment?: string | null
          communication_rating?: number
          created_at?: string
          environment_rating?: number
          id?: string
          organization_id?: string
          payment_rating?: number
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string | null
          organization_id: string
          profile_id: string
          role: Database["public"]["Enums"]["org_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          organization_id: string
          profile_id: string
          role?: Database["public"]["Enums"]["org_role"]
        }
        Update: {
          created_at?: string | null
          organization_id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["org_role"]
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_verifications: {
        Row: {
          company_name: string
          created_at: string
          id: string
          organization_id: string
          registration_id: string
          registration_type: Database["public"]["Enums"]["org_registration_type"]
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          showreel_url: string | null
          status: Database["public"]["Enums"]["org_verification_status"]
          submitted_by: string
          updated_at: string
          website_url: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          id?: string
          organization_id: string
          registration_id: string
          registration_type: Database["public"]["Enums"]["org_registration_type"]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          showreel_url?: string | null
          status?: Database["public"]["Enums"]["org_verification_status"]
          submitted_by: string
          updated_at?: string
          website_url: string
        }
        Update: {
          company_name?: string
          created_at?: string
          id?: string
          organization_id?: string
          registration_id?: string
          registration_type?: Database["public"]["Enums"]["org_registration_type"]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          showreel_url?: string | null
          status?: Database["public"]["Enums"]["org_verification_status"]
          submitted_by?: string
          updated_at?: string
          website_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_verifications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_verifications_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          about: string | null
          city: string | null
          created_at: string | null
          created_by: string | null
          id: string
          is_verified: boolean | null
          logo_url: string | null
          name: string
          slug: string
          state: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          city?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_verified?: boolean | null
          logo_url?: string | null
          name: string
          slug: string
          state?: string | null
          website?: string | null
        }
        Update: {
          about?: string | null
          city?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_verified?: boolean | null
          logo_url?: string | null
          name?: string
          slug?: string
          state?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          created_at: string | null
          credited_at: string | null
          gst_paise: number
          id: string
          invoice_no: string | null
          method: string | null
          pack_id: number
          profile_id: string
          provider: string | null
          provider_order_id: string | null
          provider_payment_id: string | null
          status: Database["public"]["Enums"]["payment_status"] | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          created_at?: string | null
          credited_at?: string | null
          gst_paise?: number
          id?: string
          invoice_no?: string | null
          method?: string | null
          pack_id: number
          profile_id: string
          provider?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
        }
        Update: {
          amount_paise?: number
          created_at?: string | null
          credited_at?: string | null
          gst_paise?: number
          id?: string
          invoice_no?: string | null
          method?: string | null
          pack_id?: number
          profile_id?: string
          provider?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "credit_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profile_id: string
        }
        Update: {
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_items: {
        Row: {
          created_at: string | null
          description: string | null
          external_url: string | null
          id: string
          is_featured: boolean | null
          label: string | null
          media_id: string | null
          position: number | null
          profile_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          external_url?: string | null
          id?: string
          is_featured?: boolean | null
          label?: string | null
          media_id?: string | null
          position?: number | null
          profile_id: string
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          external_url?: string | null
          id?: string
          is_featured?: boolean | null
          label?: string | null
          media_id?: string | null
          position?: number | null
          profile_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_items_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolio_items_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      position_applications: {
        Row: {
          applicant_id: string
          created_at: string | null
          id: string
          message: string | null
          position_id: string
          status: Database["public"]["Enums"]["application_status"] | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          created_at?: string | null
          id?: string
          message?: string | null
          position_id: string
          status?: Database["public"]["Enums"]["application_status"] | null
        }
        Update: {
          applicant_id?: string
          created_at?: string | null
          id?: string
          message?: string | null
          position_id?: string
          status?: Database["public"]["Enums"]["application_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "position_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "project_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media: {
        Row: {
          media_id: string
          position: number | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          media_id: string
          position?: number | null
          post_id: string
        }
        Update: {
          media_id?: string
          position?: number | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_media_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_shares: {
        Row: {
          created_at: string | null
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_shares_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string | null
          collective_id: string | null
          comments_count: number | null
          created_at: string | null
          department_id: number | null
          id: string
          kind: Database["public"]["Enums"]["post_kind"] | null
          label: string | null
          likes_count: number | null
          project_id: string | null
          shares_count: number | null
          updated_at: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string | null
          collective_id?: string | null
          comments_count?: number | null
          created_at?: string | null
          department_id?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["post_kind"] | null
          label?: string | null
          likes_count?: number | null
          project_id?: string | null
          shares_count?: number | null
          updated_at?: string | null
          visibility?: string | null
        }
        Update: {
          author_id?: string
          body?: string | null
          collective_id?: string | null
          comments_count?: number | null
          created_at?: string | null
          department_id?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["post_kind"] | null
          label?: string | null
          likes_count?: number | null
          project_id?: string | null
          shares_count?: number | null
          updated_at?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_collective_id_fkey"
            columns: ["collective_id"]
            isOneToOne: false
            referencedRelation: "collectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_departments: {
        Row: {
          department_id: number
          is_primary: boolean | null
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          department_id: number
          is_primary?: boolean | null
          profile_id: string
        }
        Update: {
          department_id?: number
          is_primary?: boolean | null
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_departments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_tags: {
        Row: {
          id: number
          kind: string
          position: number | null
          profile_id: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          kind?: string
          position?: number | null
          profile_id: string
          tag: string
        }
        Update: {
          id?: number
          kind?: string
          position?: number | null
          profile_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_tags_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          availability:
            | Database["public"]["Enums"]["availability_status"]
            | null
          available_from: string | null
          avatar_url: string | null
          bio: string | null
          city: string | null
          collaborators_count: number | null
          connections_count: number | null
          country: string | null
          cover_url: string | null
          created_at: string | null
          followers_count: number | null
          following_count: number | null
          full_name: string
          headline: string | null
          id: string
          intents: string[] | null
          is_verified: boolean | null
          languages: string[] | null
          onboarding_completed: boolean | null
          primary_role: string | null
          profile_completeness: number | null
          project_credits_count: number | null
          search: unknown
          state: string | null
          ui_language: string | null
          updated_at: string | null
          username: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          availability?:
            | Database["public"]["Enums"]["availability_status"]
            | null
          available_from?: string | null
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          collaborators_count?: number | null
          connections_count?: number | null
          country?: string | null
          cover_url?: string | null
          created_at?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name: string
          headline?: string | null
          id: string
          intents?: string[] | null
          is_verified?: boolean | null
          languages?: string[] | null
          onboarding_completed?: boolean | null
          primary_role?: string | null
          profile_completeness?: number | null
          project_credits_count?: number | null
          search?: never
          state?: string | null
          ui_language?: string | null
          updated_at?: string | null
          username: string
          years_experience?: number | null
        }
        Update: {
          availability?:
            | Database["public"]["Enums"]["availability_status"]
            | null
          available_from?: string | null
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          collaborators_count?: number | null
          connections_count?: number | null
          country?: string | null
          cover_url?: string | null
          created_at?: string | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string
          headline?: string | null
          id?: string
          intents?: string[] | null
          is_verified?: boolean | null
          languages?: string[] | null
          onboarding_completed?: boolean | null
          primary_role?: string | null
          profile_completeness?: number | null
          project_credits_count?: number | null
          search?: never
          state?: string | null
          ui_language?: string | null
          updated_at?: string | null
          username?: string
          years_experience?: number | null
        }
        Relationships: []
      }
      project_credits: {
        Row: {
          created_at: string | null
          created_by: string | null
          department_id: number | null
          id: string
          is_selected: boolean | null
          note: string | null
          profile_id: string
          project_id: string
          proof_url: string | null
          role_title: string
          status: Database["public"]["Enums"]["credit_status"] | null
          verified_at: string | null
          verified_by: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          department_id?: number | null
          id?: string
          is_selected?: boolean | null
          note?: string | null
          profile_id: string
          project_id: string
          proof_url?: string | null
          role_title: string
          status?: Database["public"]["Enums"]["credit_status"] | null
          verified_at?: string | null
          verified_by?: string | null
          year?: number | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          department_id?: number | null
          id?: string
          is_selected?: boolean | null
          note?: string | null
          profile_id?: string
          project_id?: string
          proof_url?: string | null
          role_title?: string
          status?: Database["public"]["Enums"]["credit_status"] | null
          verified_at?: string | null
          verified_by?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "project_credits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_credits_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_credits_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_credits_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_credits_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_payouts: {
        Row: {
          amount_inr: number | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          crew_member_id: string
          day_rate: number | null
          days_worked: number | null
          id: string
          milestone_title: string | null
          paid_at: string | null
          payout_type: Database["public"]["Enums"]["payout_type"]
          project_id: string
          recruiter_id: string
          released_at: string | null
          status: Database["public"]["Enums"]["payout_status"]
          total_inr: number | null
          updated_at: string
          work_dates: string[] | null
        }
        ComputedFields: never
        Insert: {
          amount_inr?: number | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by: string
          crew_member_id: string
          day_rate?: number | null
          days_worked?: number | null
          id?: string
          milestone_title?: string | null
          paid_at?: string | null
          payout_type: Database["public"]["Enums"]["payout_type"]
          project_id: string
          recruiter_id: string
          released_at?: string | null
          status: Database["public"]["Enums"]["payout_status"]
          total_inr?: never
          updated_at?: string
          work_dates?: string[] | null
        }
        Update: {
          amount_inr?: number | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          crew_member_id?: string
          day_rate?: number | null
          days_worked?: number | null
          id?: string
          milestone_title?: string | null
          paid_at?: string | null
          payout_type?: Database["public"]["Enums"]["payout_type"]
          project_id?: string
          recruiter_id?: string
          released_at?: string | null
          status?: Database["public"]["Enums"]["payout_status"]
          total_inr?: never
          updated_at?: string
          work_dates?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "project_payouts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_payouts_crew_member_id_fkey"
            columns: ["crew_member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_payouts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_payouts_recruiter_id_fkey"
            columns: ["recruiter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_positions: {
        Row: {
          created_at: string | null
          department_id: number
          description: string | null
          id: string
          pay_note: string | null
          profile_id: string | null
          project_id: string
          status: Database["public"]["Enums"]["position_status"] | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          department_id: number
          description?: string | null
          id?: string
          pay_note?: string | null
          profile_id?: string | null
          project_id: string
          status?: Database["public"]["Enums"]["position_status"] | null
          title: string
        }
        Update: {
          created_at?: string | null
          department_id?: number
          description?: string | null
          id?: string
          pay_note?: string | null
          profile_id?: string | null
          project_id?: string
          status?: Database["public"]["Enums"]["position_status"] | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_positions_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_positions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_positions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          city: string | null
          commitments: string[] | null
          compensation: Database["public"]["Enums"]["comp_type"] | null
          cover_url: string | null
          created_at: string | null
          end_date: string | null
          id: string
          is_published: boolean | null
          language: string | null
          organization_id: string | null
          owner_id: string
          release_year: number | null
          start_date: string | null
          state: string | null
          status: Database["public"]["Enums"]["project_status"] | null
          summary: string | null
          title: string
          type: Database["public"]["Enums"]["project_type"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          commitments?: string[] | null
          compensation?: Database["public"]["Enums"]["comp_type"] | null
          cover_url?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          is_published?: boolean | null
          language?: string | null
          organization_id?: string | null
          owner_id: string
          release_year?: number | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["project_status"] | null
          summary?: string | null
          title: string
          type?: Database["public"]["Enums"]["project_type"] | null
          updated_at?: string | null
        }
        Update: {
          city?: string | null
          commitments?: string[] | null
          compensation?: Database["public"]["Enums"]["comp_type"] | null
          cover_url?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          is_published?: boolean | null
          language?: string | null
          organization_id?: string | null
          owner_id?: string
          release_year?: number | null
          start_date?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["project_status"] | null
          summary?: string | null
          title?: string
          type?: Database["public"]["Enums"]["project_type"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          author_id: string
          body: string
          created_at: string | null
          id: string
          project_id: string | null
          recipient_id: string
          relationship: string | null
          status: Database["public"]["Enums"]["recommendation_state"] | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string | null
          id?: string
          project_id?: string | null
          recipient_id: string
          relationship?: string | null
          status?: Database["public"]["Enums"]["recommendation_state"] | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string | null
          id?: string
          project_id?: string | null
          recipient_id?: string
          relationship?: string | null
          status?: Database["public"]["Enums"]["recommendation_state"] | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string | null
          id: string
          reason: string
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"] | null
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          reason: string
          reporter_id: string
          status?: Database["public"]["Enums"]["report_status"] | null
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"] | null
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          alerts_enabled: boolean | null
          created_at: string | null
          filters: Json | null
          id: string
          name: string | null
          owner_id: string
          query: string | null
        }
        ComputedFields: never
        Insert: {
          alerts_enabled?: boolean | null
          created_at?: string | null
          filters?: Json | null
          id?: string
          name?: string | null
          owner_id: string
          query?: string | null
        }
        Update: {
          alerts_enabled?: boolean | null
          created_at?: string | null
          filters?: Json | null
          id?: string
          name?: string | null
          owner_id?: string
          query?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_searches_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spotlights: {
        Row: {
          credits_spent: number
          department_id: number
          ends_at: string
          id: string
          profile_id: string
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          credits_spent: number
          department_id: number
          ends_at: string
          id?: string
          profile_id: string
          starts_at?: string | null
        }
        Update: {
          credits_spent?: number
          department_id?: number
          ends_at?: string
          id?: string
          profile_id?: string
          starts_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spotlights_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spotlights_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      swipes: {
        Row: {
          created_at: string
          direction: string
          id: string
          job_id: string | null
          swiper_id: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          direction: string
          id?: string
          job_id?: string | null
          swiper_id: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          direction?: string
          id?: string
          job_id?: string | null
          swiper_id?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "swipes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "swipes_swiper_id_fkey"
            columns: ["swiper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          created_at: string | null
          evidence_urls: string[] | null
          id: string
          kind: Database["public"]["Enums"]["verification_kind"]
          organization_id: string | null
          profile_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["verification_state"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          evidence_urls?: string[] | null
          id?: string
          kind: Database["public"]["Enums"]["verification_kind"]
          organization_id?: string | null
          profile_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_state"] | null
        }
        Update: {
          created_at?: string | null
          evidence_urls?: string[] | null
          id?: string
          kind?: Database["public"]["Enums"]["verification_kind"]
          organization_id?: string | null
          profile_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_state"] | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          profile_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number
          profile_id: string
          updated_at?: string | null
        }
        Update: {
          balance?: number
          profile_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallets_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_project_payout: {
        Args: {
          p_project: string
          p_roles?: Database["public"]["Enums"]["org_role"][]
        }
        Returns: boolean
      }
      create_organization: {
        Args: {
          p_about?: string
          p_city?: string
          p_name: string
          p_slug: string
        }
        Returns: string
      }
      get_feed: {
        Args: { p_before?: string; p_limit?: number; p_tab?: string }
        Returns: {
          author_id: string
          body: string | null
          collective_id: string | null
          comments_count: number | null
          created_at: string | null
          department_id: number | null
          id: string
          kind: Database["public"]["Enums"]["post_kind"] | null
          label: string | null
          likes_count: number | null
          project_id: string | null
          shares_count: number | null
          updated_at: string | null
          visibility: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "posts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      grant_credits_for_payment: {
        Args: { p_payment: string }
        Returns: number
      }
      hiring_pipeline: {
        Args: { p_org: string }
        Returns: {
          applicants: number
          job_id: string
          job_title: string
          project_title: string
          shortlisted: number
          status: string
        }[]
      }
      is_conversation_member: { Args: { p_conv: string }; Returns: boolean }
      is_org_member: {
        Args: {
          p_org: string
          p_roles?: Database["public"]["Enums"]["org_role"][]
        }
        Returns: boolean
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      match_talent_for_job: {
        Args: { p_job: string; p_limit?: number }
        Returns: {
          availability: Database["public"]["Enums"]["availability_status"]
          available_from: string
          city: string
          full_name: string
          primary_role: string
          profile_id: string
          score: number
          years_experience: number
        }[]
      }
      payout_summary: {
        Args: { p_project?: string }
        Returns: {
          approved_wages: number
          pending_release: number
          total_paid: number
          unpaid_daily_wages: number
        }[]
      }
      recruiter_stats: {
        Args: { p_org: string }
        Returns: {
          active_opportunities: number
          applications_received: number
          departments_count: number
          interviews_this_week: number
          interviews_today: number
          new_this_week: number
          shortlisted: number
        }[]
      }
      refresh_profile_stats: { Args: { p: string }; Returns: undefined }
      review_organization_verification: {
        Args: {
          p_reason?: string
          p_request: string
          p_status: Database["public"]["Enums"]["org_verification_status"]
        }
        Returns: undefined
      }
      saved_by_departments: { Args: { p_post: string }; Returns: string[] }
      search_professionals: {
        Args: {
          p_availability?: Database["public"]["Enums"]["availability_status"]
          p_city?: string
          p_department?: number
          p_languages?: string[]
          p_limit?: number
          p_min_experience?: number
          p_offset?: number
          p_q?: string
          p_sort?: string
          p_verified_credits_only?: boolean
        }
        Returns: {
          availability: Database["public"]["Enums"]["availability_status"]
          available_from: string
          avatar_url: string
          city: string
          full_name: string
          headline: string
          id: string
          is_verified: boolean
          specialties: string[]
          total_count: number
          username: string
          years_experience: number
        }[]
      }
      spend_credits: {
        Args: { p_message?: string; p_product: string; p_target?: string }
        Returns: number
      }
      start_conversation: { Args: { p_recipient: string }; Returns: string }
      transition_payout: {
        Args: {
          p_id: string
          p_to: Database["public"]["Enums"]["payout_status"]
        }
        Returns: undefined
      }
      unread_conversations_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
    }
    Enums: {
      application_status:
        | "submitted"
        | "reviewing"
        | "shortlisted"
        | "interviewing"
        | "offered"
        | "rejected"
        | "withdrawn"
      availability_status: "available" | "available_from" | "busy"
      bookmark_target: "post" | "project" | "job"
      comp_type: "paid" | "stipend" | "deferred" | "unpaid"
      connection_status: "pending" | "accepted" | "declined"
      credit_status: "pending" | "verified" | "disputed"
      credit_txn_type: "purchase" | "spend" | "refund" | "bonus" | "adjustment"
      engagement_type: "contract" | "full_time" | "freelance" | "internship"
      intro_status: "pending" | "accepted" | "declined" | "expired"
      job_status: "draft" | "open" | "closed" | "filled"
      like_target: "post" | "comment"
      media_kind: "image" | "video"
      notif_type:
        | "connection_request"
        | "connection_accepted"
        | "message"
        | "post_like"
        | "post_comment"
        | "credit_request"
        | "credit_verified"
        | "recommendation_received"
        | "application_received"
        | "application_status"
        | "position_application"
        | "position_confirmed"
        | "introduction"
        | "job_match"
        | "spotlight_started"
      org_registration_type: "gst" | "cin" | "other"
      org_role: "owner" | "admin" | "recruiter"
      org_verification_status: "pending" | "verified" | "rejected"
      pay_unit: "project" | "day" | "month" | "hour"
      payment_status: "created" | "authorized" | "paid" | "failed" | "refunded"
      payout_status: "logged" | "approved" | "paid" | "pending" | "released"
      payout_type: "daily_wage" | "post_project"
      position_status: "open" | "invited" | "confirmed"
      post_kind: "post" | "photo" | "video" | "behind_the_scenes" | "showreel"
      project_status:
        | "development"
        | "recruiting"
        | "in_production"
        | "post_production"
        | "released"
      project_type:
        | "feature"
        | "short"
        | "documentary"
        | "series"
        | "web_series"
        | "ad"
        | "music_video"
        | "other"
      recommendation_state: "pending" | "visible" | "hidden"
      report_status: "open" | "reviewing" | "resolved" | "dismissed"
      verification_kind: "identity" | "credit" | "organization"
      verification_state: "pending" | "approved" | "rejected"
      work_mode: "on_set" | "hybrid" | "remote"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      application_status: [
        "submitted",
        "reviewing",
        "shortlisted",
        "interviewing",
        "offered",
        "rejected",
        "withdrawn",
      ],
      availability_status: ["available", "available_from", "busy"],
      bookmark_target: ["post", "project", "job"],
      comp_type: ["paid", "stipend", "deferred", "unpaid"],
      connection_status: ["pending", "accepted", "declined"],
      credit_status: ["pending", "verified", "disputed"],
      credit_txn_type: ["purchase", "spend", "refund", "bonus", "adjustment"],
      engagement_type: ["contract", "full_time", "freelance", "internship"],
      intro_status: ["pending", "accepted", "declined", "expired"],
      job_status: ["draft", "open", "closed", "filled"],
      like_target: ["post", "comment"],
      media_kind: ["image", "video"],
      notif_type: [
        "connection_request",
        "connection_accepted",
        "message",
        "post_like",
        "post_comment",
        "credit_request",
        "credit_verified",
        "recommendation_received",
        "application_received",
        "application_status",
        "position_application",
        "position_confirmed",
        "introduction",
        "job_match",
        "spotlight_started",
      ],
      org_registration_type: ["gst", "cin", "other"],
      org_role: ["owner", "admin", "recruiter"],
      org_verification_status: ["pending", "verified", "rejected"],
      pay_unit: ["project", "day", "month", "hour"],
      payment_status: ["created", "authorized", "paid", "failed", "refunded"],
      payout_status: ["logged", "approved", "paid", "pending", "released"],
      payout_type: ["daily_wage", "post_project"],
      position_status: ["open", "invited", "confirmed"],
      post_kind: ["post", "photo", "video", "behind_the_scenes", "showreel"],
      project_status: [
        "development",
        "recruiting",
        "in_production",
        "post_production",
        "released",
      ],
      project_type: [
        "feature",
        "short",
        "documentary",
        "series",
        "web_series",
        "ad",
        "music_video",
        "other",
      ],
      recommendation_state: ["pending", "visible", "hidden"],
      report_status: ["open", "reviewing", "resolved", "dismissed"],
      verification_kind: ["identity", "credit", "organization"],
      verification_state: ["pending", "approved", "rejected"],
      work_mode: ["on_set", "hybrid", "remote"],
    },
  },
} as const
