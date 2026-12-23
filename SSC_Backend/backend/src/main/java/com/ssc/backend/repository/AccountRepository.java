package com.ssc.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.ssc.backend.entity.Account;

public interface AccountRepository extends JpaRepository<Account, Integer> {
    Optional<Account> findByUsername(String username);
    boolean existsByUsername(String username);

    Optional<Account> findByEmailIgnoreCase(String email); 
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, Integer id);

    long countByRoleAndEnabledTrue(String role);

    @Query ("""
        SELECT a FROM Account a
        WHERE (:role IS NULL OR a.role = :role)
        AND (:enabled IS NULL OR a.enabled = :enabled)
        AND (
          :pattern IS NULL
          OR LOWER(a.username) LIKE :pattern
          OR LOWER(a.fullName) LIKE :pattern
          OR LOWER(a.email) LIKE :pattern
        )
        ORDER BY a.id ASC
    """)
    List<Account> searchAccounts(
        @Param("pattern") String pattern,
        @Param("role") String role,
        @Param("enabled") Boolean enabled
   );
}
