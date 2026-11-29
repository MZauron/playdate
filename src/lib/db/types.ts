
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "answers": {
                  Row: {
                    "answered_at": string,"invite_id": string,"kind": Database["public"]['Enums']["answer_kind"],"note": string | null,"pick_end_at": string | null,"pick_start_at": string | null,"reason": Database["public"]['Enums']["decline_reason"] | null,"time_version": number
                  }
                  Insert: {
                    "answered_at"?: string,"invite_id": string,"kind": Database["public"]['Enums']["answer_kind"],"note"?: string | null,"pick_end_at"?: string | null,"pick_start_at"?: string | null,"reason"?: Database["public"]['Enums']["decline_reason"] | null,"time_version": number
                  }
                  Update: {
                    "answered_at"?: string,"invite_id"?: string,"kind"?: Database["public"]['Enums']["answer_kind"],"note"?: string | null,"pick_end_at"?: string | null,"pick_start_at"?: string | null,"reason"?: Database["public"]['Enums']["decline_reason"] | null,"time_version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_invite_id_fkey"
      columns: ["invite_id"]
isOneToOne: true
      referencedRelation: "invites"
      referencedColumns: ["id"]
    }
                  ]
                },"availability_slots": {
                  Row: {
                    "day": string,"playdate_id": string,"slot": Database["public"]['Enums']["day_slot"]
                  }
                  Insert: {
                    "day": string,"playdate_id": string,"slot": Database["public"]['Enums']["day_slot"]
                  }
                  Update: {
                    "day"?: string,"playdate_id"?: string,"slot"?: Database["public"]['Enums']["day_slot"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "availability_slots_playdate_id_fkey"
      columns: ["playdate_id"]
isOneToOne: false
      referencedRelation: "playdates"
      referencedColumns: ["id"]
    }
                  ]
                },"check_ins": {
                  Row: {
                    "created_at": string,"id": string,"invite_id": string | null,"kind": Database["public"]['Enums']["check_in_kind"],"note": string | null,"playdate_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"invite_id"?: string | null,"kind": Database["public"]['Enums']["check_in_kind"],"note"?: string | null,"playdate_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"invite_id"?: string | null,"kind"?: Database["public"]['Enums']["check_in_kind"],"note"?: string | null,"playdate_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "check_ins_invite_id_fkey"
      columns: ["invite_id"]
isOneToOne: false
      referencedRelation: "invites"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "check_ins_playdate_id_fkey"
      columns: ["playdate_id"]
isOneToOne: false
      referencedRelation: "playdates"
      referencedColumns: ["id"]
    }
                  ]
                },"children": {
                  Row: {
                    "age_label": string,"created_at": string,"first_name": string,"id": string,"parent_id": string,"sort": number
                  }
                  Insert: {
                    "age_label": string,"created_at"?: string,"first_name": string,"id"?: string,"parent_id": string,"sort"?: number
                  }
                  Update: {
                    "age_label"?: string,"created_at"?: string,"first_name"?: string,"id"?: string,"parent_id"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "children_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"free_statuses": {
                  Row: {
                    "child_id": string,"kind": string,"parent_id": string,"set_at": string,"until": string,"words": string | null
                  }
                  Insert: {
                    "child_id": string,"kind": string,"parent_id": string,"set_at"?: string,"until": string,"words"?: string | null
                  }
                  Update: {
                    "child_id"?: string,"kind"?: string,"parent_id"?: string,"set_at"?: string,"until"?: string,"words"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "free_statuses_child_id_fkey"
      columns: ["child_id"]
isOneToOne: true
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "free_statuses_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"friend_children": {
                  Row: {
                    "child_id": string,"friend_id": string
                  }
                  Insert: {
                    "child_id": string,"friend_id": string
                  }
                  Update: {
                    "child_id"?: string,"friend_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "friend_children_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "friend_children_friend_id_fkey"
      columns: ["friend_id"]
isOneToOne: false
      referencedRelation: "friends"
      referencedColumns: ["id"]
    }
                  ]
                },"friend_links": {
                  Row: {
                    "created_at": string,"id": string,"owner_id": string,"token_hash": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"owner_id": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"owner_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "friend_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"friends": {
                  Row: {
                    "child_first_name": string | null,"created_at": string,"id": string,"kindred_user_id": string | null,"label": string,"owner_id": string,"parent_name": string,"phone_hash": string
                  }
                  Insert: {
                    "child_first_name"?: string | null,"created_at"?: string,"id"?: string,"kindred_user_id"?: string | null,"label": string,"owner_id": string,"parent_name": string,"phone_hash": string
                  }
                  Update: {
                    "child_first_name"?: string | null,"created_at"?: string,"id"?: string,"kindred_user_id"?: string | null,"label"?: string,"owner_id"?: string,"parent_name"?: string,"phone_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "friends_kindred_user_id_fkey"
      columns: ["kindred_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "friends_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "friend_id": string,"group_id": string,"owner_id": string
                  }
                  Insert: {
                    "friend_id": string,"group_id": string,"owner_id": string
                  }
                  Update: {
                    "friend_id"?: string,"group_id"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_friend_id_owner_id_fkey"
      columns: ["friend_id","owner_id"]
isOneToOne: false
      referencedRelation: "friends"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "group_members_group_id_owner_id_fkey"
      columns: ["group_id","owner_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id","owner_id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "colour": string,"created_at": string,"id": string,"name": string,"owner_id": string
                  }
                  Insert: {
                    "colour"?: string,"created_at"?: string,"id"?: string,"name": string,"owner_id": string
                  }
                  Update: {
                    "colour"?: string,"created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "channel": Database["public"]['Enums']["invite_channel"],"created_at": string,"friend_id": string,"id": string,"invitee_user_id": string | null,"label": Database["public"]['Enums']["invite_label"],"majority_notice_at": string | null,"organizer_id": string,"playdate_id": string,"token_hash": string | null
                  }
                  Insert: {
                    "channel": Database["public"]['Enums']["invite_channel"],"created_at"?: string,"friend_id": string,"id"?: string,"invitee_user_id"?: string | null,"label"?: Database["public"]['Enums']["invite_label"],"majority_notice_at"?: string | null,"organizer_id": string,"playdate_id": string,"token_hash"?: string | null
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["invite_channel"],"created_at"?: string,"friend_id"?: string,"id"?: string,"invitee_user_id"?: string | null,"label"?: Database["public"]['Enums']["invite_label"],"majority_notice_at"?: string | null,"organizer_id"?: string,"playdate_id"?: string,"token_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_friend_id_organizer_id_fkey"
      columns: ["friend_id","organizer_id"]
isOneToOne: false
      referencedRelation: "friends"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "invites_invitee_user_id_fkey"
      columns: ["invitee_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_playdate_id_organizer_id_fkey"
      columns: ["playdate_id","organizer_id"]
isOneToOne: false
      referencedRelation: "playdates"
      referencedColumns: ["id","organizer_id"]
    }
                  ]
                },"notification_settings": {
                  Row: {
                    "new_invites": boolean,"parent_id": string,"reminder": string,"reminder_set_at": string,"replies": boolean
                  }
                  Insert: {
                    "new_invites"?: boolean,"parent_id": string,"reminder"?: string,"reminder_set_at"?: string,"replies"?: boolean
                  }
                  Update: {
                    "new_invites"?: boolean,"parent_id"?: string,"reminder"?: string,"reminder_set_at"?: string,"replies"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_settings_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"playdate_children": {
                  Row: {
                    "child_id": string,"playdate_id": string
                  }
                  Insert: {
                    "child_id": string,"playdate_id": string
                  }
                  Update: {
                    "child_id"?: string,"playdate_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "playdate_children_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "playdate_children_playdate_id_fkey"
      columns: ["playdate_id"]
isOneToOne: false
      referencedRelation: "playdates"
      referencedColumns: ["id"]
    }
                  ]
                },"playdates": {
                  Row: {
                    "cancelled_at": string | null,"confirmed_at": string | null,"created_at": string,"end_at": string | null,"final_end_at": string | null,"final_start_at": string | null,"id": string,"links_expire_at": string,"message": string,"mode": Database["public"]['Enums']["time_mode"],"organizer_id": string,"place_address": string | null,"place_name": string | null,"place_provider_id": string | null,"start_at": string | null,"status": Database["public"]['Enums']["playdate_status"],"time_version": number,"timezone": string,"title": string,"updated_at": string
                  }
                  Insert: {
                    "cancelled_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"end_at"?: string | null,"final_end_at"?: string | null,"final_start_at"?: string | null,"id"?: string,"links_expire_at": string,"message": string,"mode": Database["public"]['Enums']["time_mode"],"organizer_id": string,"place_address"?: string | null,"place_name"?: string | null,"place_provider_id"?: string | null,"start_at"?: string | null,"status"?: Database["public"]['Enums']["playdate_status"],"time_version"?: number,"timezone"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"end_at"?: string | null,"final_end_at"?: string | null,"final_start_at"?: string | null,"id"?: string,"links_expire_at"?: string,"message"?: string,"mode"?: Database["public"]['Enums']["time_mode"],"organizer_id"?: string,"place_address"?: string | null,"place_name"?: string | null,"place_provider_id"?: string | null,"start_at"?: string | null,"status"?: Database["public"]['Enums']["playdate_status"],"time_version"?: number,"timezone"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "playdates_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"first_name": string,"id": string,"phone_hash": string | null,"updated_at": string
                  }
                  Insert: {
                    "created_at"?: string,"first_name": string,"id": string,"phone_hash"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"first_name"?: string,"id"?: string,"phone_hash"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"parent_id": string
                  }
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"parent_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"parent_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reminders_sent": {
                  Row: {
                    "id": string,"parent_id": string,"playdate_id": string,"sent_at": string,"starts_at": string
                  }
                  Insert: {
                    "id"?: string,"parent_id": string,"playdate_id": string,"sent_at"?: string,"starts_at": string
                  }
                  Update: {
                    "id"?: string,"parent_id"?: string,"playdate_id"?: string,"sent_at"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_sent_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_sent_playdate_id_fkey"
      columns: ["playdate_id"]
isOneToOne: false
      referencedRelation: "playdates"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_places": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"is_favourite": boolean,"name": string | null,"owner_id": string,"provider_place_id": string | null,"source": Database["public"]['Enums']["place_source"]
                  }
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"is_favourite"?: boolean,"name"?: string | null,"owner_id": string,"provider_place_id"?: string | null,"source": Database["public"]['Enums']["place_source"]
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"is_favourite"?: boolean,"name"?: string | null,"owner_id"?: string,"provider_place_id"?: string | null,"source"?: Database["public"]['Enums']["place_source"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_places_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "befriend":
{ Args: { "p_a": string,"p_b": string }; Returns: boolean
                           },
"claim_reminder":
{ Args: { "p_parent_id": string,"p_playdate_id": string,"p_starts_at": string }; Returns: boolean
                           },
"clean_up_old_playdates":
{ Args: { "p_cutoff": string }; Returns: {
              "links_removed": number,"notes_removed": number
            }[]
                           },
"create_playdate_with_invites":
{ Args: { "p_invites": Json,"p_playdate": Json }; Returns: string
                           },
"create_profile_with_children":
{ Args: { "p_children": Json,"p_first_name": string,"p_id": string,"p_phone_hash": string }; Returns: undefined
                           },
"friends_free_now":
{ Args: { "p_now": string,"p_viewer": string }; Returns: {
              "child_first_name": string,"friend_id": string,"kind": string,"until": string,"words": string
            }[]
                           },
"is_invited_to":
{ Args: { "p_playdate": string }; Returns: boolean
                           },
"is_organizer_of":
{ Args: { "p_playdate": string }; Returns: boolean
                           },
"organizes_for_me":
{ Args: { "p_profile": string }; Returns: boolean
                           },
"place_like_counts":
{ Args: { "p_ids": (string)[],"p_min": number }; Returns: {
              "parents": number,"provider_place_id": string
            }[]
                           },
"popular_places":
{ Args: { "p_limit": number,"p_min": number }; Returns: {
              "parents": number,"provider_place_id": string
            }[]
                           },
"save_group":
{ Args: { "p_friend_ids": (string)[],"p_group_id": string,"p_name": string,"p_owner_id": string }; Returns: string
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string,"p_parent_id": string }; Returns: boolean
                           },
"set_free_status":
{ Args: { "p_child_id": string,"p_kind": string,"p_parent_id": string,"p_until": string,"p_words": string }; Returns: boolean
                           },
"set_friend_children":
{ Args: { "p_child_ids": (string)[],"p_friend_id": string,"p_owner_id": string }; Returns: number
                           },
"set_playdate_children":
{ Args: { "p_child_ids": (string)[],"p_organizer_id": string,"p_playdate_id": string }; Returns: number
                           },
"update_playdate":
{ Args: { "p_add": Json,"p_delete_answers": boolean,"p_label": Database["public"]['Enums']["invite_label"],"p_organizer_id": string,"p_playdate": Json,"p_playdate_id": string,"p_remove": (string)[] }; Returns: undefined
                           },
"update_profile_with_children":
{ Args: { "p_children": Json,"p_first_name": string,"p_id": string }; Returns: boolean
                           }
          }
          Enums: {
            "answer_kind": "yes"|"no"|"pick","check_in_kind": "here"|"late"|"all_good"|"heading_home","day_slot": "morning"|"afternoon"|"evening","decline_reason": "maybe_another_time"|"busy"|"not_feeling_well"|"too_far"|"other_plans","invite_channel": "app"|"text","invite_label": "none"|"updated"|"new_time","place_source": "typed"|"searched","playdate_status": "collecting"|"confirmed"|"cancelled","time_mode": "set_time"|"availability"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "answer_kind": ["yes", "no", "pick"],"check_in_kind": ["here", "late", "all_good", "heading_home"],"day_slot": ["morning", "afternoon", "evening"],"decline_reason": ["maybe_another_time", "busy", "not_feeling_well", "too_far", "other_plans"],"invite_channel": ["app", "text"],"invite_label": ["none", "updated", "new_time"],"place_source": ["typed", "searched"],"playdate_status": ["collecting", "confirmed", "cancelled"],"time_mode": ["set_time", "availability"]
          }
        }
} as const
