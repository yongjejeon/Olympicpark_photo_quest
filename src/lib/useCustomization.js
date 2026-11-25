import { useSyncExternalStore } from 'react'
import { getOwnedItems, subscribeOwnedItems } from './customizationInventory.js'
import { getCustomization, subscribeCustomization } from './customization.js'

const ownedSnapshot = () => JSON.stringify(getOwnedItems())

export function useOwnedItems() {
    const snapshot = useSyncExternalStore(subscribeOwnedItems, ownedSnapshot, () => '[]')
    return JSON.parse(snapshot)
}

function subscribe(listener) {
    const offItems = subscribeOwnedItems(listener)
    const offCustomization = subscribeCustomization(listener)
    return () => {
        offItems()
        offCustomization()
    }
}

const savedSnapshot = () => JSON.stringify(getCustomization())

export function useSavedCustomization() {
    const snapshot = useSyncExternalStore(subscribe, savedSnapshot, savedSnapshot)
    return JSON.parse(snapshot)
}
