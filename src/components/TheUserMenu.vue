<template>
    <div>
        <v-menu v-model="showMenu" bottom left offset-y :min-width="220">
            <template #activator="{ on: menu, attrs }">
                <v-tooltip bottom :disabled="showMenu">
                    <template #activator="{ on: tooltip }">
                        <v-btn icon tile v-bind="attrs" :aria-label="username" v-on="{ ...tooltip, ...menu }">
                            <v-icon>{{ mdiAccount }}</v-icon>
                        </v-btn>
                    </template>
                    <span>{{ username }}</span>
                </v-tooltip>
            </template>
            <v-list dense class="the-user-menu">
                <v-list-item>
                    <v-list-item-icon class="align-self-center mr-4">
                        <v-icon>{{ mdiAccount }}</v-icon>
                    </v-list-item-icon>
                    <v-list-item-content class="py-1">
                        <v-list-item-title>{{ username }}</v-list-item-title>
                        <v-list-item-subtitle>{{ userType }}</v-list-item-subtitle>
                    </v-list-item-content>
                </v-list-item>
                <v-divider class="mt-2 mb-1" />
                <v-list-item link @click="showPasswordDialog = true">
                    <v-list-item-icon class="mr-4">
                        <v-icon>{{ mdiLockReset }}</v-icon>
                    </v-list-item-icon>
                    <v-list-item-title>{{ $t('Settings.UsersTab.ChangePassword') }}</v-list-item-title>
                </v-list-item>
                <v-list-item link @click="$emit('manage-users')">
                    <v-list-item-icon class="mr-4">
                        <v-icon>{{ mdiAccountMultiple }}</v-icon>
                    </v-list-item-icon>
                    <v-list-item-title>{{ $t('App.UserMenu.ManageUsers') }}</v-list-item-title>
                </v-list-item>
                <v-list-item link @click="logout">
                    <v-list-item-icon class="mr-4">
                        <v-icon>{{ mdiLogout }}</v-icon>
                    </v-list-item-icon>
                    <v-list-item-title>{{ $t('App.UserMenu.Logout') }}</v-list-item-title>
                </v-list-item>
            </v-list>
        </v-menu>
        <!-- v-if instead of v-model, so the form never keeps an entered password -->
        <v-dialog
            v-if="showPasswordDialog"
            :value="true"
            persistent
            width="500"
            :fullscreen="isMobile"
            @keydown.esc="closePasswordDialog">
            <v-card class="user-password-dialog">
                <template v-if="isLdapUser">
                    <v-card-title>{{ $t('Settings.UsersTab.ChangePassword') }}</v-card-title>
                    <v-card-text>{{ $t('App.UserMenu.LdapPasswordDescription') }}</v-card-text>
                    <v-card-actions class="d-flex justify-end">
                        <v-btn text color="primary" @click="closePasswordDialog">{{ $t('Buttons.Close') }}</v-btn>
                    </v-card-actions>
                </template>
                <user-form v-else :user="{ username }" @close="closePasswordDialog" @saved="closePasswordDialog" />
            </v-card>
        </v-dialog>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import UserForm from '@/components/settings/Users/UserForm.vue'
import { mdiAccount, mdiAccountMultiple, mdiLockReset, mdiLogout } from '@mdi/js'

@Component({
    components: { UserForm },
})
export default class TheUserMenu extends Mixins(BaseMixin) {
    mdiAccount = mdiAccount
    mdiAccountMultiple = mdiAccountMultiple
    mdiLockReset = mdiLockReset
    mdiLogout = mdiLogout

    showMenu = false
    showPasswordDialog = false

    get username(): string {
        return this.$store.state.socket.username ?? ''
    }

    // Moonraker can't change the password of an LDAP user
    get isLdapUser(): boolean {
        return this.$store.state.socket.authSource === 'ldap'
    }

    get userType(): string {
        return this.$t(`App.UserMenu.${this.isLdapUser ? 'LdapUser' : 'MoonrakerUser'}`).toString()
    }

    closePasswordDialog() {
        this.showPasswordDialog = false
    }

    async logout(): Promise<void> {
        await this.$store.dispatch('socket/logout')
        this.$socket.close()
        window.location.reload()
    }
}
</script>
